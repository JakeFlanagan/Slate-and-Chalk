import { randomUUID } from "node:crypto";
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { auditLog, children, days, member, organization, user } from "@/db/schema";
import { withHousehold, withSystem } from "@/db/tenant";
import { createHousehold } from "./households";
import { deleteAccount, deleteHousehold, soleOwnerOf } from "./households-delete";
import { mailBody } from "./mail";
import { clearLimit, clientIp, rateLimit } from "./rate-limit";
import { putFile, readFileBytes } from "./storage";

const person = async (name: string) => {
  const id = `acc-${name}`;
  await db.insert(user).values({ id, name, email: `${name}@example.com` });
  return id;
};
let files: string;

beforeAll(async () => {
  files = await mkdtemp(path.join(tmpdir(), "slate-files-"));
  vi.stubEnv("STORAGE_DIR", files);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await pool.end();
});

describe("limits", () => {
  it("lets so many through, then stops, per key", async () => {
    const key = `test:${randomUUID()}`;
    for (let i = 0; i < 3; i++) expect((await rateLimit(key, 3, 60_000)).ok).toBe(true);
    const r = await rateLimit(key, 3, 60_000);
    expect(r.ok).toBe(false);
    expect(r.retryAfterMs).toBeGreaterThan(50_000);
    expect((await rateLimit(`${key}-other`, 3, 60_000)).ok).toBe(true);
  });

  it("starts again once the time is up, and counts tries made at once", async () => {
    const key = `test:${randomUUID()}`;
    expect((await rateLimit(key, 1, 30)).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 60));
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(true);
    const many = await Promise.all(Array.from({ length: 10 }, () => rateLimit(`${key}-b`, 4, 60_000)));
    expect(many.filter((m) => m.ok)).toHaveLength(4);
  });

  it("can be cleared after a correct password", async () => {
    const key = `test:${randomUUID()}`;
    await rateLimit(key, 1, 60_000);
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(false);
    await clearLimit(key);
    expect((await rateLimit(key, 1, 60_000)).ok).toBe(true);
  });

  it("believes only the address our own proxy added", () => {
    const h = (v: string) => new Headers({ "x-forwarded-for": v });
    expect(clientIp(h("1.1.1.1, 9.9.9.9"))).toBe("9.9.9.9");
    vi.stubEnv("TRUSTED_PROXIES", "2");
    expect(clientIp(h("6.6.6.6, 1.1.1.1, 9.9.9.9"))).toBe("1.1.1.1");
    vi.stubEnv("TRUSTED_PROXIES", "0");
    expect(clientIp(h("6.6.6.6"))).toBe("unknown");
    vi.stubEnv("TRUSTED_PROXIES", "1");
  });
});

describe("email", () => {
  it("shows names as text, never as code", () => {
    const { html, text } = mailBody({ to: "a@example.com", subject: "x", lines: ["<script>hi</script>"], button: { label: "Go", url: 'https://x.example/?a=1&b="2"' } });
    expect(html).not.toContain("<script>");
    expect(html).toContain('href="https://x.example/?a=1&amp;b=&quot;2&quot;"');
    expect(text).toContain("<script>hi</script>");
  });
});

describe("deleting", () => {
  it("takes a household's records and files, and leaves the neighbours alone", async () => {
    const [a, b] = [await person("ann"), await person("bob")];
    const gone = await createHousehold({ userId: a, name: "Gone", region: "wales", theme: "chalkboard", child: { name: "Robin" } });
    const stays = await createHousehold({ userId: b, name: "Stays", region: "england", theme: "chalkboard", child: { name: "Wren" } });
    const keys = [await putFile(gone, "pdf", new Uint8Array([1])), await putFile(stays, "jpg", new Uint8Array([2]))];

    expect(await soleOwnerOf(a)).toMatchObject([{ id: gone }]);
    expect(await deleteAccount(a)).toBe("owner");
    await deleteHousehold(gone);

    await withSystem(async (tx) => {
      expect(await tx.select().from(children).where(eq(children.householdId, gone))).toHaveLength(0);
      expect(await tx.select().from(auditLog).where(eq(auditLog.householdId, gone))).toHaveLength(0);
      expect(await tx.select().from(children).where(eq(children.householdId, stays))).toHaveLength(1);
    });
    expect(await readdir(files)).toEqual([stays]);
    await expect(readFileBytes(keys[0])).rejects.toThrow();
    expect(await readFileBytes(keys[1])).toHaveLength(1);
    expect(await deleteAccount(a)).toBe("deleted");
  });

  it("a teacher can delete their account; the days they taught stay", async () => {
    const [owner, tutor] = [await person("olive"), await person("tim")];
    const h = await createHousehold({ userId: owner, name: "Shared", region: "scotland", theme: "chalkboard", child: { name: "Robin" } });
    await db.insert(member).values({ id: randomUUID(), organizationId: h, userId: tutor, role: "admin", createdAt: new Date() });
    await withHousehold(h, async (tx) => {
      const [c] = await tx.select().from(children);
      await tx.insert(days).values({ householdId: h, childId: c.id, date: "2027-01-05", teacherId: tutor });
    });
    expect(await deleteAccount(tutor)).toBe("deleted");
    const rows = await withHousehold(h, (tx) => tx.select().from(days));
    expect(rows).toMatchObject([{ date: "2027-01-05", teacherId: null }]);
    expect(await db.select().from(organization).where(eq(organization.id, h))).toHaveLength(1);
  });
});
