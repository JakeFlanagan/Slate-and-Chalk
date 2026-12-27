import { blockTemplates } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { DEFAULT_TEMPLATES } from "./timetable";

export async function ensureTemplates(tx: Tx, householdId: string) {
  const existing = await tx.select({ id: blockTemplates.id }).from(blockTemplates).limit(1);
  if (existing.length) return;
  await tx
    .insert(blockTemplates)
    .values(DEFAULT_TEMPLATES.map((t, i) => ({ householdId, kind: t.kind, subject: t.subject ?? null, label: t.label, minutes: t.minutes, alsoSubjects: t.also ?? [], sort: i })));
}
