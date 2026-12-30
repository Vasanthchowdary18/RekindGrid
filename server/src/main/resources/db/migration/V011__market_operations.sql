ALTER TABLE shop ADD COLUMN approval text NOT NULL DEFAULT 'APPROVED'
    CHECK (approval IN ('PENDING','APPROVED','REJECTED')),
    ADD COLUMN decided_by uuid REFERENCES account,
    ADD COLUMN decided_at timestamptz;
-- Preserve established shops. New applications require a staff decision.
ALTER TABLE shop ALTER COLUMN approval SET DEFAULT 'PENDING';

CREATE TABLE product_review (
    order_id uuid NOT NULL,
    device_id integer NOT NULL,
    stars integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
    comment text NOT NULL CHECK (length(comment) BETWEEN 1 AND 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    hidden_by uuid REFERENCES account,
    PRIMARY KEY (order_id,device_id),
    FOREIGN KEY (order_id,device_id) REFERENCES order_line
);
CREATE INDEX review_device ON product_review(device_id,created_at DESC) WHERE hidden_by IS NULL;
CREATE INDEX device_model ON device(model_id);
CREATE TABLE return_case (
    order_id uuid PRIMARY KEY REFERENCES orders,
    reason text NOT NULL CHECK (reason IN ('DAMAGED','INCORRECT','FAULTY','OTHER')),
    state text NOT NULL DEFAULT 'REQUESTED' CHECK (state IN ('REQUESTED','APPROVED','REJECTED','REFUNDED')),
    requested_at timestamptz NOT NULL DEFAULT now(),
    decided_by uuid REFERENCES account,
    decided_at timestamptz,
    refunded_by uuid REFERENCES account,
    refunded_at timestamptz,
    refund_id uuid UNIQUE,
    CHECK ((state='REFUNDED') = (refund_id IS NOT NULL))
);
CREATE INDEX returns_queue ON return_case(state,requested_at);
CREATE INDEX available_price ON device(price_paise,id) WHERE listed AND active_order_id IS NULL;
