import { asc, eq } from "drizzle-orm";
import { children } from "@/db/schema";
import type { Tx } from "@/db/tenant";

export async function activeKids(tx: Tx) {
  return tx.select().from(children).where(eq(children.archived, false)).orderBy(asc(children.createdAt));
}

export function pickChild<T extends { id: string }>(kids: T[], wanted: unknown): T | undefined {
  return kids.find((k) => k.id === wanted) ?? kids[0];
}
