import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db, pool } from "@/db";
import { member, user } from "@/db/schema";
import { setupAction } from "./actions";

vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ set() {}, get() {} }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));

beforeAll(async () => {
  await db.delete(user);
});
afterAll(async () => {
  await pool.end();
});

const form = (n: number) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ name: `Person ${n}`, email: `first${n}@example.com`, password: "a long password", householdName: `Home ${n}`, region: "england", theme: "chalkboard" })) fd.set(k, v);
  return fd;
};

describe("first-time setup", () => {
  it("has one winner when several people try at once", async () => {
    const r = await Promise.allSettled([1, 2, 3].map((n) => setupAction({}, form(n))));
    expect(r.filter((x) => x.status === "rejected").map((x) => (x as PromiseRejectedResult).reason.message)).toEqual(["redirect /app"]);
    expect(r.filter((x) => x.status === "fulfilled" && x.value.message?.includes("already set up"))).toHaveLength(2);
    expect(await db.select().from(user)).toHaveLength(1);
    expect(await db.select().from(member)).toMatchObject([{ role: "owner" }]);
  });
});
