import { sql } from "drizzle-orm";
import { db, type Db } from "./index";

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// The setting is local to the transaction, so a pooled connection can't carry it into another request.
export async function withHousehold<T>(householdId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!householdId) throw new Error("withHousehold needs a household id");
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.household_id', ${householdId}, true)`);
    return fn(tx);
  });
}

// Skips row-level security. Only for lookups made before the household is known.
export async function withSystem<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.bypass_rls', 'on', true)`);
    return fn(tx);
  });
}

// Superusers skip row-level security, so refuse to run as one.
export async function assertSafeDatabaseRole(): Promise<void> {
  const r = await db.execute<{ rolsuper: boolean; rolbypassrls: boolean; current_user: string }>(
    sql`select rolsuper, rolbypassrls, current_user from pg_roles where rolname = current_user`,
  );
  const row = r.rows[0];
  if (row && (row.rolsuper || row.rolbypassrls)) {
    throw new Error(
      `Database role "${row.current_user}" bypasses row-level security. Connect as an ordinary role ` +
        `(see docker/postgres-init.sql); household data would not be isolated otherwise.`,
    );
  }
}
