CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX model_search ON model USING gin (lower(name) gin_trgm_ops);
CREATE INDEX buyer_orders ON orders (buyer_id, created_at DESC, id);
CREATE INDEX held_deadlines ON orders (expires_at) WHERE status = 'HELD';
CREATE INDEX free_devices ON device (price_paise, id) WHERE active_order_id IS NULL;
CREATE INDEX pending_events ON outbox (available_at) WHERE sent_at IS NULL;
CREATE TABLE report_projection (
    order_id uuid PRIMARY KEY REFERENCES orders,
    last_seq bigint NOT NULL,
    status order_status NOT NULL,
    total_paise bigint NOT NULL CHECK (total_paise BETWEEN 1 AND 9007199254740991)
);
