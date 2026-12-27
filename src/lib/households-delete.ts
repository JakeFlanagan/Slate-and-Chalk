import { and, count, eq, inArray, ne, notExists } from "drizzle-orm";
import { db } from "@/db";
import { invitation, member, organization, session, user } from "@/db/schema";
import { deleteHouseholdFiles } from "./storage";

export async function deleteHousehold(householdId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.update(session).set({ activeOrganizationId: null }).where(eq(session.activeOrganizationId, householdId));
    await tx.delete(organization).where(eq(organization.id, householdId));
    // Nobody left without a household, so the next visit is first-time setup again.
    await tx.delete(user).where(notExists(tx.select({ id: member.id }).from(member).where(eq(member.userId, user.id))));
  });
  await deleteHouseholdFiles(householdId);
}

export async function soleOwnerOf(userId: string): Promise<{ id: string; name: string }[]> {
  const mine = await db
    .select({ id: organization.id, name: organization.name })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.userId, userId), eq(member.role, "owner")));
  if (mine.length === 0) return [];
  const others = await db
    .select({ id: member.organizationId, n: count() })
    .from(member)
    .where(and(inArray(member.organizationId, mine.map((m) => m.id)), eq(member.role, "owner"), ne(member.userId, userId)))
    .groupBy(member.organizationId);
  return mine.filter((m) => !others.some((o) => o.id === m.id));
}

export async function deleteAccount(userId: string): Promise<"deleted" | "owner"> {
  if ((await soleOwnerOf(userId)).length > 0) return "owner";
  await db.transaction(async (tx) => {
    const [u] = await tx.select({ email: user.email }).from(user).where(eq(user.id, userId));
    if (u) await tx.delete(invitation).where(eq(invitation.email, u.email));
    await tx.delete(user).where(eq(user.id, userId));
  });
  return "deleted";
}
