-- Run against the application database with application writers stopped.
-- Hibernate schema updates add columns but do not backfill legacy version values.
-- Only missing versions are initialized; existing versions and stock are preserved.
BEGIN;
UPDATE products SET version = 0 WHERE version IS NULL;
ALTER TABLE products ALTER COLUMN version SET DEFAULT 0;
ALTER TABLE products ALTER COLUMN version SET NOT NULL;
COMMIT;
