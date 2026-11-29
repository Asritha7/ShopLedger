var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 1,
    sku: 'GRN-001',
    name: 'Rice',
    category: 'Grains',
    unit: 'bag',
    hsn: '1006',
    price: 640,
    stock: stock,
    reserved: reserved,
    reorderLevel: 10
  };
}

// Match the stored line shape in routes/orders.js.
function makeLine(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

function makePendingOrder() {
  var product = makeProduct(4, 1);
  var order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [makeLine(product, 2)]
  };
  var db = { products: [product], orders: [order] };
  return { db: db, product: product, order: order };
}

test('check accepts the last sellable unit', function () {
  var product = makeProduct(1, 0);

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [makeLine(product, 1)]), {
    ok: true
  });
});

test('check rejects two units when only one is sellable', function () {
  var product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeLine(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: direct stock check accepts quantity zero', function () {
  var product = makeProduct(1, 0);

  assert.deepEqual(inventory.check([product], [makeLine(product, 0)]), {
    ok: true
  });
});

test('check accepts the one unreserved unit out of four', function () {
  var product = makeProduct(4, 3);

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [makeLine(product, 1)]), {
    ok: true
  });
});

test('cancelling a pending order restores physical stock', function () {
  var fixture = makePendingOrder();
  var product = fixture.product;
  var order = fixture.order;

  assert.equal(order.status, 'pending');
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 1);

  inventory.reserve(fixture.db.products, order.items);
  assert.equal(product.stock, 2);
  assert.equal(product.reserved, 1);

  var result = orders.cancel(fixture.db, order.id, 'Cancelled by test');

  assert.equal(result.ok, true);
  assert.equal(result.order, order);
  assert.equal(order.status, 'cancelled');
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 1);
});

test('a second cancellation is rejected without changing inventory', function () {
  var fixture = makePendingOrder();
  var order = fixture.order;
  var product = fixture.product;

  inventory.reserve(fixture.db.products, order.items);
  assert.equal(orders.cancel(fixture.db, order.id, 'First cancellation').ok, true);
  var stock = product.stock;
  var reserved = product.reserved;

  assert.deepEqual(orders.cancel(fixture.db, order.id, 'Second cancellation'), {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'First cancellation');
  assert.equal(product.stock, stock);
  assert.equal(product.reserved, reserved);
});

test('an order can buy the exact sellable quantity and cancellation restores it once', function () {
  var product = makeProduct(4, 3);
  var order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [makeLine(product, 1)] };
  var db = { products: [product], orders: [order] };
  var overLimit = inventory.check(db.products, [makeLine(product, 2)]);
  var exact = inventory.check(db.products, order.items);

  inventory.reserve(db.products, order.items);
  assert.equal(product.stock, 3);
  assert.equal(product.reserved, 3);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  var stockAfterCancel = product.stock;
  var reservedAfterCancel = product.reserved;
  assert.equal(orders.cancel(db, order.id).ok, false);

  assert.deepEqual({
    overLimitAccepted: overLimit.ok,
    exactAccepted: exact.ok,
    stockAfterCancel: stockAfterCancel,
    reservedAfterCancel: reservedAfterCancel,
    stockAfterRetry: product.stock,
    reservedAfterRetry: product.reserved
  }, {
    overLimitAccepted: false,
    exactAccepted: true,
    stockAfterCancel: 4,
    reservedAfterCancel: 3,
    stockAfterRetry: 4,
    reservedAfterRetry: 3
  });
});

test('repeated product lines share the same sellable stock limit', function () {
  var product = makeProduct(4, 1);
  var exact = [makeLine(product, 1), makeLine(product, 2)];
  var overLimit = [makeLine(product, 2), makeLine(product, 2)];

  assert.deepEqual(inventory.check([product], exact), { ok: true });
  assert.deepEqual(inventory.check([product], overLimit), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});
