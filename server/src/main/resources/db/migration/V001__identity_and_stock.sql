CREATE TABLE account (
    id uuid PRIMARY KEY,
    email varchar(254) UNIQUE NOT NULL CHECK (email = lower(btrim(email))),
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'BUYER' CHECK (role IN ('BUYER','STAFF')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE model (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL,
    cpu text NOT NULL,
    UNIQUE (name, cpu)
);

CREATE TABLE device (
    id integer PRIMARY KEY CHECK (id > 0),
    model_id integer NOT NULL REFERENCES model,
    ram_gb integer NOT NULL CHECK (ram_gb > 0),
    ssd_gb integer NOT NULL CHECK (ssd_gb > 0),
    health integer NOT NULL CHECK (health BETWEEN 0 AND 100),
    grade text NOT NULL CHECK (grade IN ('Good', 'Excellent')),
    price_paise bigint NOT NULL CHECK (price_paise BETWEEN 1 AND 9007199254740991),
    version bigint NOT NULL DEFAULT 0,
    active_order_id uuid
);
