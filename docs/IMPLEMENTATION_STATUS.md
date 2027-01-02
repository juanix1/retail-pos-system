# First operational implementation

Counterpoint — live dashboard reads active products and today's sales; authorized users can create catalogue products. Create endpoint: `POST /api/create-record` (products). Roles: owner, manager, stock_controller.

## Shared security controls

- Browser requests carry the signed-in user's Neon Auth bearer token.
- Server routes verify the token signature and issuer against the project's Neon Auth JWKS.
- The server resolves the user's membership in the product's own Neon development database.
- Queries and inserts are scoped to that membership's organisation or workspace.
- Create routes enforce product-specific membership roles and validate submitted fields.
- Database credentials remain server-side; no database secret is sent to the browser.

## Verification status

SQL query shapes and insert column sets were checked against the existing development-branch PostgreSQL schemas with non-executing EXPLAIN statements. The newest frontend and API changes still require a successful Vercel preview build and authenticated browser testing before they can be called deployed or end-to-end verified.

## Next-stage operational endpoint

`POST /api/create-sale` creates a completed sale, snapshots product names/prices into sale lines, and writes negative stock movements. Branch and product ownership are checked. Inventory availability/oversell prevention and payment tender records still need to be added.

The new endpoint is committed on the development branch. It has not yet been deployed or browser-tested; the current verification is limited to schema inspection and non-executing SQL planning checks.

## Interface connection

The dashboard now includes a checkout form using live branch/product options. The server prices from the product catalogue and writes sale lines plus stock movements.

The form and API are committed to the development branch. The current deployment quota still prevents a fresh preview build, so this interface change has not yet been browser-tested.

## Additional safeguards

Cash checkout now creates a confirmed `payment_records` row in the same SQL statement as the completed sale and stock movements. M-Pesa/card provider confirmation is not yet integrated; the current form is explicitly cash-only.

## Inventory availability safeguard

Cash checkout now aggregates duplicate product lines, locks the selected active branch row to serialize checkout attempts at that branch, calculates each product's stock from branch stock movements, and refuses the sale if any requested quantity exceeds available stock. The sale, payment record and negative stock movements remain one SQL statement. Inventory receiving and adjustments are still needed to maintain stock; this safeguard has not yet been deployed or browser-tested.


## Inventory receiving and adjustments

`POST /api/adjust-stock` records a positive or negative stock movement with a required reason. Owners, managers and stock controllers can use it; the branch and product must belong to the current organisation, and adjustments cannot make stock negative. It uses the same branch lock as checkout to coordinate concurrent inventory changes. A dedicated receiving/purchase-order workflow and UI remain outstanding; the endpoint is not browser-tested.


## Inventory adjustment interface
- Added a branch/product stock movement form for positive receipts and negative corrections.
- The UI uses `POST /api/adjust-stock`; the API enforces owner/manager/stock-controller permissions, organisation ownership, required reason and non-negative stock balance.
- Multi-workspace accounts now require an explicit active-workspace choice before operational data is shown.
- Supplier purchase orders and formal receiving against purchase orders remain separate future work.


## Build verification (1 January 2027)
- The current development-branch frontend completed its production build in an isolated Node 22 build sandbox.
- This confirms frontend compilation and bundling only; authenticated browser workflows, API runtime behaviour and provider integrations still require separate verification.
- The latest source is committed on `development`. A fresh Vercel preview deployment remains subject to the team's daily deployment quota; no new deployment is claimed here.


## Barcode checkout and receipts
- The product catalogue now exposes barcode values to checkout. Cashiers can scan a barcode or enter a SKU and press Enter to select the matching product before completing a sale.
- `GET /api/sale-receipt?sale_id=...` returns tenant-scoped sale details, item snapshots and payment records. The workspace lists recent sales and supports receipt preview/printing.
- The existing checkout CTE combines duplicate product lines, locks the branch to serialize stock changes, verifies branch stock and writes sale, items, cash payment and stock movements atomically.
- The latest barcode and receipt changes still need a fresh frontend build and authenticated checkout/receipt browser test. M-Pesa payments, refunds with actual cash/provider settlement, purchase orders and supplier management remain outstanding.


## Latest development build verification (1 January 2027)
- After the barcode and receipt updates, `npm install --no-audit --no-fund` and `npm run build` passed in a Node 22 sandbox. This is a frontend production build, not authenticated end-to-end verification.


## Organisation membership safety audit (1 January 2027)
- The operational record-creation endpoint now rejects ambiguous multi-organisation membership with HTTP 409 rather than silently choosing the first membership.
- Protected operational endpoints were reviewed for first-membership selection. The remaining `LIMIT 1` uses are limited to the workspace-creation existence guard and the `/api/me` membership-list response; neither is used to select an organisation for a business operation.
- Multi-workspace accounts now require an explicit active-workspace choice; protected requests are scoped to that selected workspace and the API verifies membership on every protected request.


## Final workspace and infrastructure verification — 2 January 2027

- Multi-workspace accounts now require an explicit active-workspace choice when more than one membership exists. The choice is persisted in browser storage, changing it updates the active selection, and protected interface requests send the selected workspace ID.
- Every protected API route is covered by the workspace-security test: bearer-token verification, selected-workspace header, membership validation, tenant-scoped lookup, and fail-closed handling unless exactly one membership matches.
- The development security/build workflow passed after the explicit selector change: security tests, production build, and runtime smoke test.
- The production Neon branch has its product migration applied and the public application tables verified. Production Neon Auth is provisioned, localhost origins are disabled, and the production Vercel origin is trusted.
- Production-only database and Neon Auth environment variables are saved in the matching Vercel project. This does not mean a new production deployment has occurred.
- Fresh Vercel deployments are currently blocked by the team's daily deployment API quota. The tested code remains on the `development` branch; production `main` has not been replaced.
