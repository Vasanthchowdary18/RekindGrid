-- Zero represents an absent drive or unknown capacity.
ALTER TABLE device DROP CONSTRAINT device_ssd_gb_check, DROP CONSTRAINT device_ram_gb_check,
    ADD CHECK (ssd_gb >= 0 AND ram_gb >= 0),
    ADD COLUMN brand text NOT NULL DEFAULT '',
    ADD COLUMN hdd_gb integer NOT NULL DEFAULT 0,
    ADD COLUMN gpu text NOT NULL DEFAULT '',
    ADD COLUMN screen text NOT NULL DEFAULT '',
    ADD COLUMN os text NOT NULL DEFAULT '';
ALTER TABLE orders DROP CONSTRAINT orders_demo_address_check,
    ADD CHECK (demo_address ~ '^(DEMO_PUNE|DEMO_HYD|(SHOP|HOME_[1-9][0-9]{0,2})_(411001|500081|560001|600001|400001|110001|520010|523001|530001|700001))$');
