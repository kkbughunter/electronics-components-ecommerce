-- Adds the checkout payment-fee policy to an existing store safely.
-- Rerunnable on PostgreSQL and repairs a partially applied nullable column.
BEGIN;

ALTER TABLE company_detail
    ADD COLUMN IF NOT EXISTS collect_payment_fee boolean DEFAULT true;
UPDATE company_detail
SET collect_payment_fee = true
WHERE collect_payment_fee IS NULL;
ALTER TABLE company_detail
    ALTER COLUMN collect_payment_fee SET DEFAULT true,
    ALTER COLUMN collect_payment_fee SET NOT NULL;

ALTER TABLE company_detail
    ADD COLUMN IF NOT EXISTS payment_fee_percentage numeric(5,2) DEFAULT 2.00;
UPDATE company_detail
SET payment_fee_percentage = 2.00
WHERE payment_fee_percentage IS NULL;
ALTER TABLE company_detail
    ALTER COLUMN payment_fee_percentage SET DEFAULT 2.00,
    ALTER COLUMN payment_fee_percentage SET NOT NULL;

COMMIT;
