CREATE TABLE attempt (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders,
    outcome text NOT NULL CHECK (outcome IN ('APPROVE','DECLINE')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_approval ON attempt(order_id) WHERE outcome = 'APPROVE';

CREATE TABLE request_key (
    actor_id uuid REFERENCES account,
    operation text,
    key uuid,
    body_hash text NOT NULL,
    result_id uuid,
    response_code integer,
    PRIMARY KEY (actor_id, operation, key)
);
CREATE TABLE order_event (
    id uuid PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders,
    seq bigint NOT NULL CHECK (seq > 0),
    status order_status NOT NULL,
    actor_id uuid REFERENCES account,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (order_id, seq)
);
CREATE TABLE outbox (
    id uuid PRIMARY KEY,
    event_id uuid UNIQUE NOT NULL REFERENCES order_event,
    payload jsonb NOT NULL,
    available_at timestamptz DEFAULT now(),
    tries integer NOT NULL DEFAULT 0,
    sent_at timestamptz
);
CREATE TABLE processed (
    event_id uuid REFERENCES order_event,
    consumer text,
    PRIMARY KEY (event_id, consumer)
);
