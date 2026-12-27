import { and, eq, inArray, notExists, sql } from "drizzle-orm";
import { lessons, scheduledLessons, unitAssignments, unitLessons, units } from "@/db/schema";
import { withHousehold, type Tx } from "@/db/tenant";
import { audit } from "@/lib/audit";
import { importPack } from "@/lib/packs";
import type { ISODate } from "@/plan/dates";
import { loadYears, reflow } from "@/plan/planner";
import { typicalEnglishYear } from "@/plan/terms";
import { unplanAssignments } from "@/plan/units";
import { schoolYearStarting } from "@/planning/year";
import { LEVELS, STAGES, readyPlan, type Level, type StageId } from "./ready";

const TITLES = new Map<string, { stage: StageId; level: Level }>(STAGES.flatMap((s) => LEVELS.map((l) => [`${s.name}: ${l.name}`, { stage: s.id, level: l.id }] as const)));

type Who = { householdId: string; userId: string; childId: string; today: ISODate };

export async function addPlan(who: Who, choice: { stage: StageId; level: Level; start: ISODate; replaceTimetable: boolean }) {
  const years = await withHousehold(who.householdId, (tx) => loadYears(tx));
  const covered = years.some((y) => y.startsOn <= choice.start && y.endsOn >= choice.start);
  const year = covered ? null : typicalEnglishYear(schoolYearStarting(choice.start));
  const pack = { ...readyPlan(choice.stage, choice.level, choice.start, year ? [...years, year] : years, true), ...(year ? { school_year: year } : {}) };
  return importPack({ householdId: who.householdId, userId: who.userId, pack, childId: who.childId, date: choice.start, today: who.today, topUp: true, replaceTimetable: choice.replaceTimetable });
}

export type PlanInUse = { title: string; taught: number; total: number };

export async function plansInUse(tx: Tx, childId: string): Promise<PlanInUse[]> {
  const rows = await tx
    .select({ title: lessons.sourcePack, total: sql<number>`count(distinct ${lessons.id})::int`, taught: sql<number>`count(distinct ${lessons.id}) filter (where ${scheduledLessons.status} = 'done')::int` })
    .from(unitAssignments)
    .innerJoin(unitLessons, eq(unitLessons.unitId, unitAssignments.unitId))
    .innerJoin(lessons, eq(lessons.id, unitLessons.lessonId))
    .leftJoin(scheduledLessons, eq(scheduledLessons.lessonId, lessons.id))
    .where(and(eq(unitAssignments.childId, childId), inArray(lessons.sourcePack, [...TITLES.keys()])))
    .groupBy(lessons.sourcePack);
  return rows.map((r) => ({ title: r.title!, taught: r.taught, total: r.total }));
}

export async function removePlan(who: Who, title: string): Promise<boolean> {
  if (!TITLES.has(title)) return false;
  return withHousehold(who.householdId, async (tx) => {
    const mine = await tx
      .selectDistinct({ id: unitAssignments.id, unitId: unitAssignments.unitId })
      .from(unitAssignments)
      .innerJoin(unitLessons, eq(unitLessons.unitId, unitAssignments.unitId))
      .innerJoin(lessons, eq(lessons.id, unitLessons.lessonId))
      .where(and(eq(unitAssignments.childId, who.childId), eq(lessons.sourcePack, title)));
    if (!mine.length) return false;
    const ids = mine.map((m) => m.id);
    await unplanAssignments(tx, ids);
    await tx.delete(unitAssignments).where(inArray(unitAssignments.id, ids));
    await tx.delete(units).where(and(inArray(units.id, mine.map((m) => m.unitId)), notExists(tx.select({ id: unitAssignments.id }).from(unitAssignments).where(eq(unitAssignments.unitId, units.id)))));
    await tx.delete(lessons).where(
      and(
        eq(lessons.householdId, who.householdId),
        eq(lessons.sourcePack, title),
        notExists(tx.select({ id: scheduledLessons.id }).from(scheduledLessons).where(eq(scheduledLessons.lessonId, lessons.id))),
        notExists(tx.select({ id: unitLessons.lessonId }).from(unitLessons).where(eq(unitLessons.lessonId, lessons.id))),
      ),
    );
    await reflow(tx, who.householdId, who.childId, who.today);
    await audit(tx, who.householdId, who.userId, "plan.removed", title);
    return true;
  });
}
