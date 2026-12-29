CREATE TABLE cart (
    id uuid PRIMARY KEY,
    buyer_id uuid UNIQUE NOT NULL REFERENCES account,
    version bigint NOT NULL DEFAULT 0
);
CREATE TABLE cart_item (
    cart_id uuid REFERENCES cart,
    device_id integer REFERENCES device,
    quoted_paise bigint NOT NULL CHECK (quoted_paise BETWEEN 1 AND 9007199254740991),
    PRIMARY KEY (cart_id, device_id)
);

CREATE TYPE order_status AS ENUM ('HELD','PAID','PACKED','SHIPPED','DELIVERED','CANCELLED','EXPIRED');
CREATE TABLE orders (
    id uuid PRIMARY KEY,
    buyer_id uuid NOT NULL REFERENCES account,
    demo_address text NOT NULL CHECK (demo_address IN ('DEMO_PUNE','DEMO_HYD')),
    total_paise bigint NOT NULL CHECK (total_paise BETWEEN 1 AND 9007199254740991),
    status order_status NOT NULL,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0
);
ALTER TABLE device ADD FOREIGN KEY (active_order_id) REFERENCES orders;
CREATE TABLE order_line (
    order_id uuid REFERENCES orders,
    device_id integer REFERENCES device,
    price_paise bigint NOT NULL CHECK (price_paise BETWEEN 1 AND 9007199254740991),
    snapshot_json jsonb NOT NULL,
    PRIMARY KEY (order_id, device_id)
);
