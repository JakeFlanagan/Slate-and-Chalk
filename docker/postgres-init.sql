-- Runs once, when the Postgres volume is first created. The app connects as "slate", an ordinary
-- role that owns the database but cannot bypass row-level security. The superuser stays for
-- maintenance only.
\set app_password `echo "$SLATE_DB_PASSWORD"`
CREATE ROLE slate LOGIN PASSWORD :'app_password' NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB;
CREATE DATABASE slate OWNER slate;
