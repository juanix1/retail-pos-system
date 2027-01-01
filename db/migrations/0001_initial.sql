-- Initial domain schema. Applied only to the isolated development branch.
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','admin','manager','staff','viewer')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id,user_id)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_user_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_org_created_idx ON audit_events(organization_id,created_at DESC);

CREATE TABLE locations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, code text NOT NULL, UNIQUE(organization_id,code));
CREATE TABLE product_categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, parent_id uuid REFERENCES product_categories(id), UNIQUE(organization_id,name));
CREATE TABLE products (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), category_id uuid REFERENCES product_categories(id), sku text NOT NULL, barcode text, name text NOT NULL, unit text NOT NULL DEFAULT 'piece', cost_price numeric(14,2) NOT NULL DEFAULT 0 CHECK(cost_price>=0), selling_price numeric(14,2) NOT NULL DEFAULT 0 CHECK(selling_price>=0), active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,sku));
CREATE UNIQUE INDEX products_org_barcode_idx ON products(organization_id,barcode) WHERE barcode IS NOT NULL;
CREATE TABLE stock_balances (organization_id uuid NOT NULL REFERENCES organizations(id), location_id uuid NOT NULL REFERENCES locations(id), product_id uuid NOT NULL REFERENCES products(id), quantity numeric(14,3) NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(location_id,product_id));
CREATE TABLE stock_movements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), location_id uuid NOT NULL REFERENCES locations(id), product_id uuid NOT NULL REFERENCES products(id), movement_type text NOT NULL CHECK(movement_type IN ('receipt','sale','adjustment','transfer_in','transfer_out','return')), quantity_delta numeric(14,3) NOT NULL CHECK(quantity_delta<>0), reference text, actor_user_id text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE customers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), name text NOT NULL, phone text, email text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE registers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), location_id uuid NOT NULL REFERENCES locations(id), name text NOT NULL, active boolean NOT NULL DEFAULT true);
CREATE TABLE cashier_sessions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), register_id uuid NOT NULL REFERENCES registers(id), cashier_user_id text NOT NULL, opening_float numeric(14,2) NOT NULL DEFAULT 0, closing_amount numeric(14,2), opened_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz);
CREATE TABLE sales (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), location_id uuid NOT NULL REFERENCES locations(id), cashier_session_id uuid REFERENCES cashier_sessions(id), customer_id uuid REFERENCES customers(id), receipt_number text NOT NULL, status text NOT NULL DEFAULT 'completed' CHECK(status IN ('draft','completed','voided','refunded')), subtotal numeric(14,2) NOT NULL CHECK(subtotal>=0), tax_total numeric(14,2) NOT NULL DEFAULT 0, discount_total numeric(14,2) NOT NULL DEFAULT 0, grand_total numeric(14,2) NOT NULL CHECK(grand_total>=0), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,receipt_number));
CREATE TABLE sale_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES products(id), quantity numeric(14,3) NOT NULL CHECK(quantity>0), unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0), line_total numeric(14,2) NOT NULL CHECK(line_total>=0));
CREATE TABLE sale_payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sale_id uuid NOT NULL REFERENCES sales(id), method text NOT NULL, amount numeric(14,2) NOT NULL CHECK(amount>0), provider_reference text, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','failed','refunded')), created_at timestamptz NOT NULL DEFAULT now());
