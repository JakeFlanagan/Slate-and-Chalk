import { randomUUID } from "node:crypto";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { children, householdSettings, member, organization, session, user } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { audit } from "./audit";
import type { RegionId } from "./regions";
import type { ThemeId } from "./themes";

export async function userCount(): Promise<number> {
  const [{ n }] = await db.select({ n: count() }).from(user);
  return n;
}

function slugify(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${base || "household"}-${randomUUID().slice(0, 6)}`;
}

export async function createHousehold(input: {
  userId: string;
  name: string;
  region: RegionId;
  localAuthority?: string;
  theme: ThemeId;
  child?: { name: string; schoolYear?: string; dateOfBirth?: string };
}): Promise<string> {
  const householdId = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(organization).values({ id: householdId, name: input.name, slug: slugify(input.name), createdAt: new Date() });
    await tx.insert(member).values({
      id: randomUUID(),
      organizationId: householdId,
      userId: input.userId,
      role: "owner",
      createdAt: new Date(),
    });
  });
  await withHousehold(householdId, async (tx) => {
    await tx.insert(householdSettings).values({
      householdId,
      region: input.region,
      localAuthority: input.localAuthority || null,
      theme: input.theme,
    });
    if (input.child?.name) {
      await tx.insert(children).values({
        householdId,
        name: input.child.name,
        schoolYear: input.child.schoolYear || null,
        dateOfBirth: input.child.dateOfBirth || null,
        theme: input.theme,
      });
    }
    await audit(tx, householdId, input.userId, "household.created", householdId, { region: input.region });
  });
  await db.update(session).set({ activeOrganizationId: householdId }).where(eq(session.userId, input.userId));
  return householdId;
}
