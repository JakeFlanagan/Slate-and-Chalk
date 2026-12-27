import fs from "node:fs";
import path from "node:path";
import { and, asc, eq, isNull } from "drizzle-orm";
import { curricula, objectives } from "@/db/schema";
import { withSystem, type Tx } from "@/db/tenant";
import { keyStageOf, type KeyStage, type Region } from "@/activities/requirements";
import { curriculumPackSchema, type CurriculumPack } from "./schema";

// Saving the same slug again updates the wording and adds objectives. Codes never change meaning.
export async function saveCurriculum(tx: Tx, householdId: string | null, pack: CurriculumPack): Promise<string> {
  const owner = householdId ? eq(curricula.householdId, householdId) : isNull(curricula.householdId);
  let [row] = await tx.select().from(curricula).where(and(eq(curricula.slug, pack.slug), owner));
  if (row) {
    [row] = await tx
      .update(curricula)
      .set({ name: pack.name, region: pack.region ?? null, version: pack.version ?? null, licence: pack.licence ?? null, source: pack.source ?? null })
      .where(eq(curricula.id, row.id))
      .returning();
  } else {
    [row] = await tx
      .insert(curricula)
      .values({ householdId, slug: pack.slug, name: pack.name, region: pack.region ?? null, version: pack.version ?? null, licence: pack.licence ?? null, source: pack.source ?? null })
      .returning();
  }
  const existing = new Map((await tx.select().from(objectives).where(eq(objectives.curriculumId, row.id))).map((o) => [o.code, o]));
  const fresh: (typeof objectives.$inferInsert)[] = [];
  for (const [i, o] of pack.objectives.entries()) {
    const values = { subject: o.subject, stage: o.stage, strand: o.strand ?? null, text: o.text, statutory: o.statutory, sort: i };
    const old = existing.get(o.code);
    if (!old) fresh.push({ ...values, householdId, curriculumId: row.id, code: o.code });
    else if ((Object.keys(values) as (keyof typeof values)[]).some((k) => old[k] !== values[k])) await tx.update(objectives).set(values).where(eq(objectives.id, old.id));
  }
  for (let i = 0; i < fresh.length; i += 500) await tx.insert(objectives).values(fresh.slice(i, i + 500));
  return row.id;
}

export async function seedBuiltInCurricula(): Promise<number> {
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "packs", "curricula");
  if (!fs.existsSync(/*turbopackIgnore: true*/ dir)) return 0;
  let n = 0;
  for (const f of fs.readdirSync(/*turbopackIgnore: true*/ dir).filter((x) => x.endsWith(".json"))) {
    const pack = curriculumPackSchema.parse(JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ path.join(dir, f), "utf8")));
    await withSystem((tx) => saveCurriculum(tx, null, pack));
    n++;
  }
  return n;
}

export async function listCurricula(tx: Tx) {
  return tx.select().from(curricula).orderBy(asc(curricula.name));
}

export async function curriculumObjectives(tx: Tx, curriculumId: string) {
  return tx.select().from(objectives).where(eq(objectives.curriculumId, curriculumId)).orderBy(asc(objectives.sort));
}

export async function curriculumForChild(tx: Tx, child: { curriculumId: string | null; schoolYear: string | null; dateOfBirth: string | null }, region: string) {
  const all = await listCurricula(tx);
  const builtIn = all.filter((c) => c.householdId === null && c.region === region);
  const ks = keyStageOf(child, undefined, region as Region);
  return all.find((c) => c.id === child.curriculumId) ?? builtIn.find((c) => c.slug === `england-${ks}`) ?? builtIn[0] ?? all[0] ?? null;
}

const YEARS: Record<string, string> = { KS1: "Years 1 and 2", KS2: "Years 3 to 6", KS3: "Years 7 to 9", KS4: "Years 10 and 11" };
export const stageName = (stage: string) => YEARS[stage] ?? stage;

export function stageForChild(stages: string[], child: { schoolYear: string | null; dateOfBirth: string | null }, region: string | null): string | null {
  if (!region || region === "england" || stages.length < 4) return null;
  const order: KeyStage[] = ["eyfs", "ks1", "ks2", "ks3", "ks4"];
  return stages[Math.min(order.indexOf(keyStageOf(child, undefined, region as Region)), stages.length - 1)];
}
