CREATE TABLE buyer_interest (
    buyer_id uuid NOT NULL REFERENCES account ON DELETE CASCADE,
    device_id integer NOT NULL REFERENCES device ON DELETE CASCADE,
    kind text NOT NULL CHECK(kind IN ('saved','recent')),
    added timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (buyer_id,kind,device_id)
);
CREATE INDEX interest_recency ON buyer_interest(buyer_id,kind,added DESC);

CREATE TABLE shop (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id uuid UNIQUE REFERENCES account,
    name varchar(64) NOT NULL,
    pin varchar(6) NOT NULL
);
INSERT INTO shop(name,pin) VALUES
 ('Demo · Pune','411001'),('Demo · Hyderabad','500081'),('Demo · Bengaluru','560001'),
 ('Demo · Chennai','600001'),('Demo · Mumbai','400001'),('Demo · Delhi','110001'),
 ('Demo · Vijayawada','520010'),('Demo · Ongole','523001'),('Demo · Visakhapatnam','530001'),
 ('Demo · Kolkata','700001');
CREATE SEQUENCE seller_unit_id AS integer START WITH 10000000;
ALTER TABLE device ADD COLUMN shop_id int REFERENCES shop,
    ADD COLUMN listed boolean NOT NULL DEFAULT true;
CREATE INDEX device_shop ON device(shop_id) WHERE listed AND active_order_id IS NULL;
