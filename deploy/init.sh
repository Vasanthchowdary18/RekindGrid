#!/bin/sh
set -eu
psql --username postgres --dbname rekindgrid --set ON_ERROR_STOP=1 <<'SQL'
\getenv password APP_PASSWORD
CREATE ROLE rg_store LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'password';
GRANT USAGE, CREATE ON SCHEMA public TO rg_store;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SQL
