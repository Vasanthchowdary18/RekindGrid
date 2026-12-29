ALTER TABLE account ALTER COLUMN password_hash DROP NOT NULL,
    ADD COLUMN firebase_id text UNIQUE,
    ADD CONSTRAINT single_login_method CHECK ((password_hash IS NULL) <> (firebase_id IS NULL));
