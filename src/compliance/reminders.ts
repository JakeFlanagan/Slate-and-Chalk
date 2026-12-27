import { and, eq, isNull } from "drizzle-orm";
import { complianceItems } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { addDays, type ISODate } from "@/plan/dates";

const nextYear = (d: ISODate) => `${Number(d.slice(0, 4)) + 1}${d.slice(4).replace("02-29", "02-28")}`;
const nextDue = (i: { recurs: string; dueOn: ISODate }) => (i.recurs === "yearly" ? nextYear(i.dueOn) : addDays(i.dueOn, 7 * 13));

export async function completeReminder(tx: Tx, id: string, today: ISODate) {
  const [i] = await tx.update(complianceItems).set({ doneOn: today }).where(and(eq(complianceItems.id, id), isNull(complianceItems.doneOn))).returning();
  if (!i || i.recurs === "none") return;
  await tx.insert(complianceItems).values({ householdId: i.householdId, title: i.title, kind: i.kind, dueOn: nextDue(i), recurs: i.recurs, notes: i.notes, source: "user" });
}

export async function reopenReminder(tx: Tx, id: string) {
  const [i] = await tx.select().from(complianceItems).where(eq(complianceItems.id, id));
  if (!i?.doneOn) return;
  await tx.update(complianceItems).set({ doneOn: null }).where(eq(complianceItems.id, id));
  if (i.recurs === "none") return;
  // Ticking it off added the next one, which would now be there twice.
  const [next] = await tx
    .select({ id: complianceItems.id })
    .from(complianceItems)
    .where(and(eq(complianceItems.title, i.title), eq(complianceItems.recurs, i.recurs), eq(complianceItems.dueOn, nextDue(i)), isNull(complianceItems.doneOn)))
    .limit(1);
  if (next) await tx.delete(complianceItems).where(eq(complianceItems.id, next.id));
}
