ALTER TABLE attempt ADD COLUMN method text NOT NULL DEFAULT 'DEMO'
    CHECK (method IN ('DEMO','UPI','CARD','NET_BANKING'));
CREATE INDEX attempt_history ON attempt(order_id,created_at DESC);
