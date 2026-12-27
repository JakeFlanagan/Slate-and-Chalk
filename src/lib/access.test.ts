import fs from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import * as tenant from "@/db/tenant";
import { children, evidence, invitation, member, rateLimits, user } from "@/db/schema";
import { GET as getEvidence } from "@/app/api/evidence/[id]/route";
import { POST as postEvent } from "@/app/api/days/[dayId]/events/route";
import { GET as getPack } from "@/app/api/export/pack/route";
import { GET as getPlan } from "@/app/api/export/plan/route";
import { POST as postEvidence } from "@/app/api/evidence/route";
import { auth } from "./auth";
import { env } from "./env";
import { createHousehold } from "./households";
import { readForm, readJson } from "./http";
import { acceptInvitation } from "./invitations";
import { putFile } from "./storage";
import { safeNext } from "./validation";

const ctx = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@/lib/context", () => ({
  requireHousehold: async () => ctx.current,
  getSession: async () => null,
  memberships: async () => null,
}));

let household = "";
let photo = "";
const [owner, tutor] = ["access-owner", "access-tutor"];

beforeAll(async () => {
  vi.stubEnv("STORAGE_DIR", await mkdtemp(path.join(tmpdir(), "slate-access-")));
  await db.insert(user).values([owner, tutor].map((id) => ({ id, name: id, email: `${id}@example.com` })));
  household = await createHousehold({ userId: owner, name: "Access", region: "england", theme: "chalkboard", child: { name: "Robin" } });
  await db.insert(member).values({ id: "access-member", organizationId: household, userId: tutor, role: "admin", createdAt: new Date() });
  const key = await putFile(household, "png", new Uint8Array([1, 2, 3]));
  photo = await tenant.withHousehold(household, async (tx) => {
    const [c] = await tx.select().from(children);
    const [e] = await tx.insert(evidence).values({ householdId: household, childId: c.id, kind: "photo", storageKey: key, mime: "image/png", bytes: 3, takenOn: "2026-10-05" }).returning();
    return e.id;
  });
});
afterAll(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await pool.end();
});

const signedInAs = (id: string | null) => vi.spyOn(auth.api, "getSession").mockResolvedValue((id ? { user: { id }, session: { id: "s" } } : null) as never);
const fetchPhoto = (id: string, headers: Record<string, string> = {}) =>
  getEvidence(new NextRequest(`http://localhost:3000/api/evidence/${id}`, { headers }), { params: Promise.resolve({ id }) });

describe("photos", () => {
  it("open for members, and stop as soon as someone is removed", async () => {
    signedInAs(tutor);
    const ok = await fetchPhoto(photo);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("private, no-cache");
    const tag = ok.headers.get("etag")!;
    expect((await fetchPhoto(photo, { "if-none-match": tag })).status).toBe(304);

    await db.delete(member).where(eq(member.id, "access-member"));
    expect((await fetchPhoto(photo)).status).toBe(404);
    expect((await fetchPhoto(photo, { "if-none-match": tag })).status).toBe(404);
  });

  it("don't open for strangers, or for made-up ids", async () => {
    signedInAs(null);
    expect((await fetchPhoto(photo)).status).toBe(404);
    signedInAs(owner);
    expect((await fetchPhoto(photo)).status).toBe(200);
    expect((await fetchPhoto("-".repeat(36))).status).toBe(404);
  });
});

describe("requests", () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new NextRequest("http://localhost:3000/api/x", { method: "POST", body, headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "application/json", ...headers } });

  it("from another site, or for a day that can't exist, are refused", async () => {
    signedInAs(owner);
    const params = { params: Promise.resolve({ dayId: "not-a-day" }) };
    expect((await postEvent(post("{}", { origin: "https://evil.example" }), params)).status).toBe(403);
    expect((await postEvent(post("{}"), params)).status).toBe(403);
  });

  it("are cut off when they're too long, even if they don't say how long they are", async () => {
    await expect(readJson(post(JSON.stringify("x".repeat(200))), 100)).rejects.toThrow();
    expect(await readJson(post('{"a":1}'), 100)).toEqual({ a: 1 });
    const form = new FormData();
    form.set("file", new File([new Uint8Array(5000)], "a.png"));
    expect(await readForm(new Request("http://x/", { method: "POST", body: form }), 1000)).toBeNull();
    expect((await readForm(new Request("http://x/", { method: "POST", body: form }), 10_000))?.get("file")).toBeInstanceOf(File);
  });
});

describe("where sign-in sends you next", () => {
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/app\n", "javascript:alert(1)", "", undefined, 5])("ignores %j", (next) => {
    expect(safeNext(next)).toBe("/app");
  });
  it("keeps pages in the app", () => {
    expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");
  });
});

describe("settings at start-up", () => {
  const load = async (vars: Record<string, string>) => {
    vi.resetModules();
    for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
    return import("./env");
  };
  it("refuses a secret that's short, copied from an example, or one key held down", async () => {
    for (const secret of ["short", "change-me-change-me-change-me-change-me", "your-secret-goes-here-0123456789abcdef", "a".repeat(64)]) {
      const fresh = await load({ BETTER_AUTH_SECRET: secret });
      expect(() => fresh.env()).toThrow();
    }
    const fresh = await load({ BETTER_AUTH_SECRET: randomUUID().replaceAll("-", "") });
    expect(fresh.env().BETTER_AUTH_SECRET).toHaveLength(32);
  });

  it("only asks for secure cookies on https, so plain http at home still works", async () => {
    for (const [url, secure] of [["http://192.168.1.20:3000", false], ["https://school.example.com", true]] as const) {
      await load({ BETTER_AUTH_URL: url });
      expect((await import("./devices")).deviceCookieOptions.secure).toBe(secure);
      const fresh = await import("./auth");
      expect((await fresh.auth.$context).authCookies.sessionToken.attributes.secure).toBe(secure);
    }
    expect(env).toBeTypeOf("function");
  });
});

describe("invitations", () => {
  const invite = async (id: string, expiresAt: Date) =>
    db.insert(invitation).values({ id, organizationId: household, email: `${id}@example.com`, role: "admin", status: "pending", expiresAt, inviterId: owner });

  it("work once, even when accepted twice at the same moment", async () => {
    await invite("twice", new Date(Date.now() + 60_000));
    await db.insert(user).values({ id: "twice", name: "Sam", email: "twice@example.com" });
    const r = await Promise.allSettled([1, 2].map(() => acceptInvitation("twice", { id: "twice", email: "twice@example.com" })));
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.select().from(member).where(eq(member.userId, "twice"))).toHaveLength(1);
  });

  it("don't let anyone sign up once they've expired", async () => {
    await invite("late", new Date(Date.now() - 1000));
    await expect(auth.api.signUpEmail({ body: { name: "Late", email: "late@example.com", password: "a long password" } })).rejects.toThrow(/closed/);
    await invite("intime", new Date(Date.now() + 60_000));
    const long = "p".repeat(150);
    await expect(auth.api.signUpEmail({ body: { name: "In Time", email: "intime@example.com", password: long } })).resolves.toMatchObject({ user: { email: "intime@example.com" } });
  });
});

describe("downloads", () => {
  const download = (get: (req: NextRequest) => Promise<Response>, query: string) => get(new NextRequest(`http://localhost:3000/api/export?${query}`));
  const asOwner = (householdId: string) => {
    ctx.current = { user: { id: owner, name: owner, email: `${owner}@example.com` }, householdId, household: { name: "Access" }, role: "owner", settings: { region: "england", timezone: "Europe/London" } };
  };

  it("give a planning pack for your own child only", async () => {
    const other = await createHousehold({ userId: tutor, name: "Next door", region: "england", theme: "chalkboard", child: { name: "Sam" } });
    const childOf = (id: string) => tenant.withHousehold(id, async (tx) => (await tx.select().from(children))[0].id);
    const [mine, theirs] = [await childOf(household), await childOf(other)];
    asOwner(household);
    expect((await download(getPack, `child=${mine}`)).status).toBe(200);
    expect((await download(getPack, `child=${theirs}`)).status).toBe(404);
    expect((await download(getPack, "child=nonsense")).status).toBe(404);
  });

  it("give only the ready-made plans that exist, and stop at the hourly limit", async () => {
    asOwner(household);
    expect((await download(getPlan, "year=year-1&level=essentials")).status).toBe(200);
    expect((await download(getPlan, "year=../../etc&level=essentials")).status).toBe(404);
    await db.update(rateLimits).set({ count: 1000 });
    expect((await download(getPlan, "year=year-1&level=essentials")).status).toBe(429);
    expect((await download(getPack, "")).status).toBe(429);
    await db.delete(rateLimits);
  });
});

// Every action file is found and tried, so a new one can't miss its check.
describe("viewers", () => {
  const root = path.join(process.cwd(), "src/app/app");
  const files = (fs.readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith("actions.ts") && f !== "setup-actions.ts" && f !== path.join("settings", "account", "actions.ts"));

  it.each(files)("can't change anything through %s", async (file) => {
    ctx.current = { user: { id: "v", name: "V", email: "v@example.com" }, householdId: household, household: { name: "Access" }, role: "member", settings: { region: "england", timezone: "Europe/London" } };
    const network = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    const touched = [vi.spyOn(tenant, "withHousehold"), vi.spyOn(db, "insert"), vi.spyOn(db, "update"), vi.spyOn(db, "delete"), vi.spyOn(db, "transaction")];
    const actions = Object.entries((await import(path.join(root, file))) as Record<string, unknown>).filter(([, f]) => typeof f === "function") as [string, (...a: unknown[]) => Promise<unknown>][];
    expect(actions.length).toBeGreaterThan(0);
    for (const [name, action] of actions) {
      touched.forEach((t) => t.mockClear());
      await action(randomUUID(), new FormData(), new FormData()).catch((e: Error) => expect(e.message, name).toMatch(/^Viewers can't/));
      for (const t of touched) expect(t, name).not.toHaveBeenCalled();
    }
    touched.forEach((t) => t.mockRestore());
    network.mockRestore();
  });

  it("can't upload", async () => {
    const r = await postEvidence(new NextRequest("http://localhost:3000/api/evidence", { method: "POST", body: new FormData(), headers: { host: "localhost:3000", origin: "http://localhost:3000" } }));
    expect(r.status).toBe(403);
  });
});
