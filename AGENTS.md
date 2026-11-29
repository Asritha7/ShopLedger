# Repository Guidelines

## Stack

- Node.js with CommonJS JavaScript, Express (`^4.17.1`), and body-parser (`^1.19.0`), as declared in `package.json`.
- `server.js` serves plain HTML, CSS, and browser JavaScript from `public/` and mounts the routers under `/api`.
- `lib/store.js` synchronously reads and rewrites the full JSON snapshot in `data/db.json`.

## Module map

- `routes/customers.js` — List Khata customers and record settlements.
- `routes/orders.js` — List, fetch, create, and cancel orders.
- `routes/products.js` — List products with sellable stock and list active coupons.
- `routes/reports.js` — Serve dashboard and GST reports, pricing previews, and admin export.
- `lib/coupons.js` — Normalize and validate coupon codes and calculate discounts.
- `lib/dates.js` — Format dates, normalize date keys, and determine fiscal years.
- `lib/inventory.js` — Find products, check sellable stock, deduct or release units, and summarize inventory.
- `lib/invoice.js` — Calculate invoice figures and render printable HTML.
- `lib/ledger.js` — Manage Khata charges, reversals, balances, and settlements.
- `lib/orders.js` — Add, fetch, filter, and cancel order records.
- `lib/pricing.js` — Compute checkout totals, including apportioned discounts and GST.
- `lib/reports.js` — Compute dashboard metrics and GST reconciliation.
- `lib/store.js` — Read and write the JSON store and append audit entries.
- `lib/tax.js` — Resolve GST rates and split tax into CGST and SGST.

## Commands

- `npm start` — Start the application via `node server.js`.
- `node --test` — Run tests with Node.js's built-in test runner. The `npm test` script is a failing placeholder.

## Mandatory engineering rules

- Write characterization tests before changing existing behavior.
- Change only the source files and functions permitted by the selected ticket.
- Use isolated in-memory fixtures. Tests must never read or write `data/db.json`.
- Add no dependencies. Make the smallest fix that works.

## Current ticket — Ticket 3, order inventory

- `inventory.check()` rejects `qty >= sellable` even when the requested quantity exactly matches availability. It checks repeated product IDs independently, so their combined deduction can consume reserved units or make physical stock negative.
- `inventory.reserve()` subtracts from `stock` using the line's `id`. On cancellation, `inventory.release()` looks for `productId`, which stored lines lack. When a lookup does succeed, it reduces `reserved` and leaves `stock` depleted.
- CP1 did not specify edit permissions. Use this narrow working scope: `lib/inventory.js` only in `check()`, `reserve()`, and `release()`; `lib/orders.js` only in the inventory handling inside `cancel()`, if needed.
- Preserve unrelated behavior, including status handling, cancellation metadata, Khata reversal, pricing, and persistence. CP1's finding that creation accepts a caller-supplied `cancelled` status is outside this working scope.

## Execution discipline

- Avoid unnecessary repository scans, unrelated refactoring, and repeated verification.
- Review the final diff before opening a pull request. Never fabricate verification results.
- Never force-push or merge a pull request.
