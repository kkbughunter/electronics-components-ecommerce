-- Fixed delivery charges (replaces the per-state x weight-slab table delivery_rate).
-- Apply before deployment when Hibernate schema updates are disabled. With schema updates enabled the
-- application creates these tables and seeds the same defaults on first start; running this is still safe.
CREATE TABLE IF NOT EXISTS delivery_setting (
    id bigint PRIMARY KEY,
    default_charge numeric(12,2) NOT NULL,
    max_order_weight_kg numeric(6,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS delivery_state_charge (
    setting_id bigint NOT NULL REFERENCES delivery_setting(id),
    state_code varchar(2) NOT NULL,
    amount numeric(12,2) NOT NULL,
    PRIMARY KEY (setting_id, state_code)
);
-- Defaults: Tamil Nadu (GST state 33) pays 65, every other state 85; one checkout up to 3 kg.
-- Seeded only when the settings row is new, so re-running never undoes changes made in Setup.
WITH created AS (
    INSERT INTO delivery_setting (id, default_charge, max_order_weight_kg) VALUES (1, 85.00, 3.00)
    ON CONFLICT (id) DO NOTHING RETURNING id
)
INSERT INTO delivery_state_charge (setting_id, state_code, amount) SELECT id, '33', 65.00 FROM created;
-- delivery_rate is no longer read. Drop it once the new charges are verified:
-- DROP TABLE IF EXISTS delivery_rate;
