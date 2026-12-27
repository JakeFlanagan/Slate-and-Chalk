import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { children, devices, pairingCodes } from "@/db/schema";
import { withHousehold, withSystem } from "@/db/tenant";
import { audit } from "./audit";
import { overHttps } from "./env";

export const DEVICE_COOKIE = "slate_device";
const CODE_TTL_MS = 10 * 60 * 1000;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
// Keyed with the server secret, so a copy of the database can't be used to look codes up.
const codeHash = (code: string) => createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "").update(code).digest("hex");

export async function createPairingCode(householdId: string, childId: string, userId: string): Promise<{ code: string; expiresAt: Date }> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await withHousehold(householdId, async (tx) => {
    const [child] = await tx.select({ id: children.id }).from(children).where(eq(children.id, childId));
    if (!child) throw new Error("No such child");
    await tx.insert(pairingCodes).values({ householdId, childId, codeHash: codeHash(code), expiresAt, createdBy: userId });
    await audit(tx, householdId, userId, "device.code_created", childId);
  });
  return { code, expiresAt };
}

export async function redeemPairingCode(code: string, deviceName: string): Promise<{ token: string; childName: string } | null> {
  if (!/^\d{6}$/.test(code)) return null;
  return withSystem(async (tx) => {
    const [pc] = await tx
      .update(pairingCodes)
      .set({ usedAt: new Date() })
      .where(and(eq(pairingCodes.codeHash, codeHash(code)), isNull(pairingCodes.usedAt), gt(pairingCodes.expiresAt, new Date())))
      .returning();
    if (!pc) return null;
    const token = randomBytes(32).toString("base64url");
    const [d] = await tx
      .insert(devices)
      .values({ householdId: pc.householdId, childId: pc.childId, name: deviceName.slice(0, 60) || "Screen", tokenHash: sha256(token) })
      .returning({ id: devices.id });
    const [child] = await tx.select({ name: children.name }).from(children).where(eq(children.id, pc.childId));
    await audit(tx, pc.householdId, null, "device.paired", d.id, { childId: pc.childId, name: deviceName });
    return { token, childName: child?.name ?? "" };
  });
}

export type DeviceIdentity = { deviceId: string; householdId: string; childId: string };

export async function deviceFromToken(token: string | undefined): Promise<DeviceIdentity | null> {
  if (!token || token.length < 20) return null;
  return withSystem(async (tx) => {
    const [d] = await tx
      .select({ id: devices.id, householdId: devices.householdId, childId: devices.childId, lastSeenAt: devices.lastSeenAt })
      .from(devices)
      .where(and(eq(devices.tokenHash, sha256(token)), isNull(devices.revokedAt)))
      .limit(1);
    if (!d) return null;
    if (!d.lastSeenAt || Date.now() - d.lastSeenAt.getTime() > 5 * 60 * 1000) {
      await tx.update(devices).set({ lastSeenAt: new Date() }).where(eq(devices.id, d.id));
    }
    return { deviceId: d.id, householdId: d.householdId, childId: d.childId };
  });
}

export const deviceCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: overHttps(),
  path: "/",
  maxAge: 60 * 60 * 24 * 400,
};
