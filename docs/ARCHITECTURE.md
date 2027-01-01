# Retail POS — Technical Architecture

## Architecture decision
Standalone TypeScript application: React + Vite frontend, Supabase Auth and PostgreSQL for identity/data, and server-side Edge Functions for privileged operations. Use a dedicated Supabase project and Vercel project for this product.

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
- Enforce tenant and role access in PostgreSQL RLS; never rely only on hidden UI controls.
- Record stock changes as append-only movements; derive current stock from movements or a controlled balance.
- Store money as integer minor units or exact PostgreSQL numeric values, never floating point.
- A completed sale and its stock movements must commit atomically.
- Payment integration is an adapter; MVP can record cash/card/mobile-money payments without handling card data.

## Integrations
Barcode scanners as keyboard input first; receipt printing via browser print; M-Pesa integration only after provider and callback requirements are confirmed.

## Quality gates
Test concurrent checkout, duplicate submissions, returns, shift closeout, stock reconciliation, tenant isolation, and report totals.
