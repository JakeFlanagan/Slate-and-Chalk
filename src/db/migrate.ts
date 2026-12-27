import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "./index";
import { assertSafeDatabaseRole } from "./tenant";

export async function runMigrations(): Promise<void> {
  await assertSafeDatabaseRole();
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}

export async function migrateOrExit(): Promise<void> {
  try {
    await runMigrations();
    const { seedBuiltInCurricula } = await import("@/curriculum/store");
    await seedBuiltInCurricula();
  } catch (e) {
    console.error("Startup failed while preparing the database:", e);
    process.exit(1);
  }
}
