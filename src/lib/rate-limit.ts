import { createHash } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

// Keys can hold an email or address, so only a hash is stored.
const hashed = (key: string) => createHash("sha256").update(key).digest("hex");

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterMs: number }> {
  const hash = hashed(key);
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const [row] = await db
    .insert(rateLimits)
    .values({ key: hash, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} <= now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} <= now() then excluded.reset_at else ${rateLimits.resetAt} end`,
      },
    })
    .returning();
  if (Math.random() < 0.01) await db.delete(rateLimits).where(lt(rateLimits.resetAt, now));
  return row.count <= limit ? { ok: true, retryAfterMs: 0 } : { ok: false, retryAfterMs: Math.max(0, row.resetAt.getTime() - now.getTime()) };
}

export async function withinLimits(...limits: [string, number, number][]): Promise<boolean> {
  const results = await Promise.all(limits.map((l) => rateLimit(...l)));
  return results.every((r) => r.ok);
}

// Starts a count again, once someone has shown they aren't guessing.
export async function clearLimit(key: string): Promise<void> {
  await db.delete(rateLimits).where(eq(rateLimits.key, hashed(key)));
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const TOO_MANY = "Too many tries. Wait a few minutes, then try again.";

// X-Forwarded-For can be faked. Only the entries added by our own proxies, at the end, count.
export function clientIp(headers: Headers): string {
  const hops = Number(process.env.TRUSTED_PROXIES ?? 1) || 0;
  const list = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (hops === 0 || list.length === 0) return "unknown";
  return list[Math.max(0, list.length - hops)];
}
