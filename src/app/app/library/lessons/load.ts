import { eq } from "drizzle-orm";
import { objectives as objectiveRows } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { curriculumForChild, curriculumObjectives } from "@/curriculum/store";
import { activeKids } from "@/plan/kids";
import type { Objective } from "./builder";

export async function builderExtras(tx: Tx, region: string, wanted?: string): Promise<{ objectives: Objective[]; childName: string }> {
  const kids = await activeKids(tx);
  const ids = new Set<string>();
  for (const k of kids) {
    const c = await curriculumForChild(tx, k, region);
    if (c) ids.add(c.id);
  }
  const objectives: Objective[] = [];
  for (const id of ids) for (const o of await curriculumObjectives(tx, id)) objectives.push({ code: o.code, text: o.text, subject: o.subject, stage: o.stage });
  if (wanted && !objectives.some((o) => o.code === wanted)) {
    const [o] = await tx.select().from(objectiveRows).where(eq(objectiveRows.code, wanted)).limit(1);
    if (o) objectives.push({ code: o.code, text: o.text, subject: o.subject, stage: o.stage });
  }
  return { objectives, childName: kids.length === 1 ? kids[0].name : "your child" };
}
