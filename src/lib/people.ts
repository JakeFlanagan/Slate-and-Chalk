import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { member, user } from "@/db/schema";

export async function householdPeople(householdId: string): Promise<{ id: string; name: string }[]> {
  return db.select({ id: user.id, name: user.name }).from(member).innerJoin(user, eq(user.id, member.userId)).where(eq(member.organizationId, householdId)).orderBy(asc(member.createdAt));
}
