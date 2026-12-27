import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { invitation, member, organization, session } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "./audit";

export async function findInvitation(id: string) {
  const [row] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      householdId: invitation.organizationId,
      householdName: organization.name,
    })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .where(eq(invitation.id, id))
    .limit(1);
  if (!row) return { state: "missing" as const };
  if (row.status !== "pending") return { state: "used" as const, invite: row };
  if (row.expiresAt < new Date()) return { state: "expired" as const, invite: row };
  return { state: "ok" as const, invite: row };
}

export async function acceptInvitation(inviteId: string, user: { id: string; email: string }) {
  const found = await findInvitation(inviteId);
  if (found.state !== "ok") throw new Error("This invitation can't be used.");
  const inv = found.invite;
  if (inv.email.toLowerCase() !== user.email.toLowerCase()) throw new Error("This invitation is for a different email address.");
  await db.transaction(async (tx) => {
    const used = await tx
      .update(invitation)
      .set({ status: "accepted" })
      .where(and(eq(invitation.id, inv.id), eq(invitation.status, "pending")))
      .returning({ id: invitation.id });
    if (used.length === 0) throw new Error("This invitation can't be used.");
    const existing = await tx
      .select({ id: member.id })
      .from(member)
      .where(and(eq(member.organizationId, inv.householdId), eq(member.userId, user.id)))
      .limit(1);
    if (existing.length === 0) {
      await tx.insert(member).values({
        id: randomUUID(),
        organizationId: inv.householdId,
        userId: user.id,
        role: inv.role ?? "member",
        createdAt: new Date(),
      });
    }
    await tx.update(session).set({ activeOrganizationId: inv.householdId }).where(eq(session.userId, user.id));
  });
  await withHousehold(inv.householdId, (tx) => audit(tx, inv.householdId, user.id, "member.joined", user.id, { role: inv.role }));
}
