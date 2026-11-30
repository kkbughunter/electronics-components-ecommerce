-- Apply before deployment when Hibernate schema updates are disabled.
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS delivery_price numeric(14,2) DEFAULT 0;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS creation_request_key varchar(80);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS creation_request_hash varchar(64);
CREATE UNIQUE INDEX IF NOT EXISTS ux_purchase_creation_request ON purchase_order(creation_request_key);
