# Retail POS — Technical Architecture

## Architecture decision
Standalone TypeScript application: React + Vite frontend, Neon-hosted PostgreSQL for application data, and server-side API routes/functions for privileged operations. Deploy independently on Vercel. Neon is the database provider only; it does not provide the application's authentication, file storage, or application API layer.

## Platform boundaries
- Database: one dedicated Neon project/database for Retail POS; use pooled connection strings for serverless workloads.
- Backend: server-side API routes/functions; keep database credentials and privileged operations out of browser code.
- Authentication: provider and session strategy remain an explicit implementation decision; enforce authorisation on the server and in database access patterns.
- File storage: no file-storage dependency for the core MVP; add private object storage only if product images or exports require it.
- Hosting/source: dedicated Vercel project and this GitHub repository.

## Application modules
- Identity and business setup
- Product catalogue, categories, SKU and barcode lookup
- Checkout, sales, payments recorded, receipts and returns
- Inventory ledger, suppliers and stock adjustments
- Cashier shifts and reconciliation
- Reports and business settings

## Core data domains
Organisations, memberships/roles, branches, users, products, categories, barcodes, suppliers, customers, sales, sale_items, payment_records, returns, inventory_movements, stock_counts, cashier_shifts, and audit_events.

## Key rules
- Every business-owned row carries an organisation identifier; branch-scoped rows also carry a branch identifier.
- Enforce tenant and role access on the server and in database queries; do not rely only on hidden UI controls.
- Record stock changes as append-only movements; derive current stock from movements or a controlled balance.
- Store money as integer minor units or exact PostgreSQL numeric values, never floating point.
- A completed sale and its stock movements must commit atomically in one database transaction.
- Payment integration is an adapter; MVP can record cash/card/mobile-money payments without handling card data.
- Use parameterised queries and a least-privilege database role; never expose Neon credentials in the browser.

## Integrations
Barcode scanners as keyboard input first; receipt printing via browser print; M-Pesa integration only after provider and callback requirements are confirmed.

## Quality gates
Test concurrent checkout, duplicate submissions, returns, shift closeout, stock reconciliation, tenant isolation, and report totals.
