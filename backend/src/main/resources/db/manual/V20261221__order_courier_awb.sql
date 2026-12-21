-- Courier and AWB (air waybill) number for shipped orders; the tracking link is derived from the courier.
-- Apply before deployment when Hibernate schema updates are disabled.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier varchar(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS awb_number varchar(40);
