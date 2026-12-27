import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "@/db";
import { householdSettings, member, organization, session as sessions } from "@/db/schema";
import { withHousehold } from "@/db/tenant";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export const memberships = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const [current] = await db
    .select({ householdId: member.organizationId, role: member.role })
    .from(member)
    .where(eq(member.userId, session.user.id))
    .orderBy(asc(member.createdAt))
    .limit(1);
  if (current && current.householdId !== session.session.activeOrganizationId)
    await db.update(sessions).set({ activeOrganizationId: current.householdId }).where(eq(sessions.id, session.session.id));
  return { session, current: current ?? null };
});

export const requireHousehold = cache(async () => {
  const m = await memberships();
  if (!m) redirect("/sign-in");
  if (!m.current) redirect("/no-household");
  const { householdId, role } = m.current;
  const [household] = await db.select().from(organization).where(eq(organization.id, householdId)).limit(1);
  const settings = await withHousehold(householdId, async (tx) => {
    const [s] = await tx.select().from(householdSettings).limit(1);
    return s ?? (await tx.insert(householdSettings).values({ householdId }).returning())[0];
  });
  return { user: m.session.user, householdId, household, role, settings };
});
