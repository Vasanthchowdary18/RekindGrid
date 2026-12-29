ALTER TABLE account
    DROP CONSTRAINT single_login_method,
    ADD CONSTRAINT has_login_method CHECK (password_hash IS NOT NULL OR firebase_id IS NOT NULL),
    ADD COLUMN display_name varchar(60) NOT NULL DEFAULT '',
    ADD COLUMN profile_version bigint NOT NULL DEFAULT 0;

CREATE TABLE buyer_address (
    buyer_id uuid REFERENCES account(id) ON DELETE CASCADE,
    position integer NOT NULL CHECK (position BETWEEN 0 AND 4),
    code text NOT NULL,
    PRIMARY KEY (buyer_id, code),
    UNIQUE(buyer_id, position)
);
