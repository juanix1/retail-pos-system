# Development database inventory

**Environment:** Neon development branch `retail-pos-dev`  
**Database:** `neondb`  
**Status:** Existing schema inspected; no schema changes made during this inventory.

## Existing application tables

- `audit_events`
- `branches`
- `memberships`
- `organisations`
- `payment_records`
- `products`
- `sale_items`
- `sales`
- `stock_movements`

## Membership roles observed

`owner`, `manager`, `cashier`, `stock_controller`.

## Baseline notes

- `memberships` associates an Auth user ID with an organisation and role.
- The unique constraint on `(organisation_id, auth_user_id)` prevents duplicate memberships in one organisation.
- Application tables are in `public`; Managed Neon Auth tables are in `neon_auth` and must not be manually altered.
- Treat this inventory as an observed baseline, not a migration. Future schema changes must be additive, versioned, and verified against this branch before release.
