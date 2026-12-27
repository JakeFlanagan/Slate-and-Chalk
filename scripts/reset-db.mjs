import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url || !/\/slate_(test|e2e)(_[a-z]+)?(\?|$)/.test(url)) {
  console.error("reset-db only runs against slate_test or slate_e2e");
  process.exit(1);
}
const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query("drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;");
await client.end();
