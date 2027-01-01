# Counterpoint — Retail POS

A multi-tenant point-of-sale and inventory workspace for retail shops, covering checkout, stock control, branch operations and receipts.

## Current capabilities
- Neon Auth sign-in with server-verified JWTs.
- Organisation-scoped products and branches.
- Product catalogue creation for authorised roles.
- Checkout with live branch/product options and barcode/SKU lookup.
- Server-calculated sale prices and saved item snapshots.
- Cash checkout with a confirmed cash payment record.
- Stock availability checks, duplicate-line aggregation and branch locking to reduce overselling.
- Stock receipts/adjustments with a required reason; negative stock balances are rejected.
- Recent sales, tenant-scoped receipt lookup, receipt preview and browser printing.

## Roles and security
Current operational role checks include owner, manager and stock controller. APIs verify Neon Auth JWTs against the project's JWKS and scope business queries to the user's organisation. Ambiguous multiple-organisation membership currently fails closed with HTTP 409; an explicit organisation selector is planned.

## Technology
React, TypeScript, Vite, serverless TypeScript API routes, Neon Postgres and Neon Auth. PostgreSQL transactions/CTEs and row locks protect checkout and inventory consistency.

## Local development
Requirements: Node.js 22+ and npm.

```bash
git clone https://github.com/juanix1/retail-pos-system.git
cd retail-pos-system
npm install
npm run dev
```

Production build check: `npm run build`.

## Environment variables
- `VITE_NEON_AUTH_URL` — browser-facing Neon Auth endpoint.
- `DATABASE_URL` — server-only Neon Postgres connection string.
- `NEON_AUTH_JWKS_URL` — JWKS endpoint for token verification.
- `NEON_AUTH_ISSUER` — expected JWT issuer.

Use the dedicated Retail POS Neon development branch. Never commit credentials or expose database secrets through `VITE_` variables.

## API overview
- `POST /api/create-record` — create supported catalogue records, including products.
- `POST /api/create-sale` — atomically create a cash sale, item snapshots, payment record and stock movements.
- `POST /api/adjust-stock` — record a justified positive or negative stock movement.
- `GET /api/sale-receipt?sale_id=...` — retrieve a tenant-scoped receipt.

Protected routes require a bearer token and enforce role and organisation checks.

## Verification and limitations
The development branch has passed frontend production build checks. Selected SQL query shapes were checked against the development schema. These checks do not constitute authenticated end-to-end testing or a production deployment; the application is not yet declared production-ready.

## Planned work
M-Pesa/card integration with verified callbacks; refunds and settlement reconciliation; suppliers and purchase orders; explicit organisation selection; automated permission and cross-tenant tests; authenticated browser testing and reporting.

## Project status
Active development on `development`. Production deployment is pending.

## Workspace selection and automated checks

After sign-in, the application loads the user's workspace memberships and displays a workspace selector with each workspace name and role. Protected interface requests send the active workspace in the `x-workspace-id` header. Protected API handlers verify the bearer token, require exactly one membership matching the selected workspace, and use the verified membership scope for tenant-owned data operations. Missing or non-member workspace selections fail closed.

GitHub Actions runs on pushes to `development` and pull requests targeting `development`. It runs the workspace security regression checks, the TypeScript/Vite production build, and a local built-application HTTP smoke test. These automated checks do not replace authenticated end-to-end tests against a live Neon database.
