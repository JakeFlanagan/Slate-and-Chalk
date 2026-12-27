import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "./index";
import { children, lessons, organization } from "./schema";
import { assertSafeDatabaseRole, withHousehold, withSystem } from "./tenant";

const A = "household-a";
const B = "household-b";

beforeAll(async () => {
  await db.insert(organization).values([
    { id: A, name: "A", slug: "a", createdAt: new Date() },
    { id: B, name: "B", slug: "b", createdAt: new Date() },
  ]);
  await withHousehold(A, (tx) => tx.insert(children).values({ householdId: A, name: "Robin" }));
  await withHousehold(B, (tx) => tx.insert(children).values({ householdId: B, name: "Beatrice" }));
});

afterAll(async () => {
  await pool.end();
});

describe("household isolation", () => {
  it("the app's database role cannot bypass row-level security", async () => {
    await expect(assertSafeDatabaseRole()).resolves.toBeUndefined();
  });

  it("covers every table that belongs to a household", async () => {
    const r = await db.execute<{ name: string }>(sql`
      select c.table_name as name from information_schema.columns c
      join pg_class t on t.oid = format('%I.%I', c.table_schema, c.table_name)::regclass
      where c.table_schema = 'public' and c.column_name = 'household_id'
        and not (t.relrowsecurity and t.relforcerowsecurity and exists (select 1 from pg_policy p where p.polrelid = t.oid))`);
    expect(r.rows).toEqual([]);
  });

  it("a household only sees its own children", async () => {
    const a = await withHousehold(A, (tx) => tx.select().from(children));
    expect(a.map((c) => c.name)).toEqual(["Robin"]);
    const b = await withHousehold(B, (tx) => tx.select().from(children));
    expect(b.map((c) => c.name)).toEqual(["Beatrice"]);
  });

  it("an unscoped query sees nothing", async () => {
    expect(await db.select().from(children)).toEqual([]);
  });

  it("filtering by another household's id still returns nothing", async () => {
    const rows = await withHousehold(A, (tx) => tx.select().from(children).where(eq(children.householdId, B)));
    expect(rows).toEqual([]);
  });

  it("cannot write a row into another household", async () => {
    await expect(
      withHousehold(A, (tx) => tx.insert(children).values({ householdId: B, name: "Intruder" })),
    ).rejects.toThrow();
  });

  it("cannot change another household's rows", async () => {
    await withHousehold(A, (tx) => tx.update(children).set({ name: "Changed" }).where(eq(children.name, "Beatrice")));
    const b = await withHousehold(B, (tx) => tx.select().from(children));
    expect(b[0].name).toBe("Beatrice");
  });

  it("built-in lessons are readable by every household but writable by none", async () => {
    await withSystem((tx) => tx.insert(lessons).values({ subject: "phonics", title: "Built-in" }));
    const seenByA = await withHousehold(A, (tx) => tx.select().from(lessons));
    expect(seenByA.map((l) => l.title)).toContain("Built-in");
    await withHousehold(A, (tx) => tx.update(lessons).set({ title: "Hijacked" }).where(eq(lessons.title, "Built-in")));
    const after = await withHousehold(B, (tx) => tx.select().from(lessons));
    expect(after.map((l) => l.title)).toContain("Built-in");
  });

  it("a household's own lessons stay private", async () => {
    await withHousehold(A, (tx) => tx.insert(lessons).values({ householdId: A, subject: "maths", title: "A only" }));
    const seenByB = await withHousehold(B, (tx) => tx.select().from(lessons));
    expect(seenByB.map((l) => l.title)).not.toContain("A only");
  });
});
