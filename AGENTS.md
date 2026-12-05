# Repository Guidelines

## Project Structure and Module Organization

ShopLedger is a Node.js and Express point-of-sale app for billing, inventory, and customer ledgers. Run commands from the directory containing `package.json`.

- `server.js` wires up Express, serves static files, mounts routers under `/api`, and serves printable invoices.
- `routes/` handles product, order, customer, and report requests. `lib/` contains reusable pricing, tax, inventory, ledger, reporting, invoice, and storage logic.
- `public/` contains the browser UI in `index.html`, `js/app.js`, and `css/style.css`. See `docs/architecture.svg` for the architecture diagram.
- `test/` covers invoice totals, order date filtering, and ledger settlements.
- `config.js` holds shop settings. `data/db.json` is the local operational store.

## Build, Test, and Development Commands

- `npm ci` installs dependencies from `package-lock.json`.
- `npm start` runs `server.js`. Open `http://localhost:3000` by default. Set `PORT` to override it.
- `node --test` runs the test suite. Use `node --test test/invoice.test.js` for invoice tests or `node --test test/orders-ledger.test.js` for order and ledger tests.
- `node --check lib/pricing.js` checks JavaScript syntax. Substitute the path of each changed JavaScript file.

The browser assets are served directly. The project has no build, lint, or formatter script.

## Coding Style and Naming Conventions

Use two-space indentation, single quotes, semicolons, and camelCase names in JavaScript. Follow the surrounding CommonJS style on the server and plain JavaScript in the browser. Keep HTTP handling in `routes/` and reusable business rules in `lib/`. Validate request values before using them in calculations or persisting them. Preserve compatibility with existing records and use `lib/store.js` for database access.

## Testing Guidelines

Run `node --test` because `npm test` is a placeholder that exits with status 1. Name test files `test/<feature>.test.js` and use `node:test` with `node:assert/strict`. Describe the expected behavior in each test name. The repository defines no coverage threshold. Use disposable data for checks that write records. For pricing, GST, or coupon changes, verify that checkout and printable invoice totals agree.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short, imperative commit subjects such as `Fix GST rounding on invoices`. In the pull request, explain the behavior change, list the checks you ran, link the relevant issue if available, and attach screenshots for visible UI changes.
