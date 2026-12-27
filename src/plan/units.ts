import { and, asc, eq, inArray } from "drizzle-orm";
import { children, days, lessons, scheduledLessons, unitAssignments, unitLessons, units } from "@/db/schema";
import type { Tx } from "@/db/tenant";

export async function unitsOverview(tx: Tx) {
  const us = await tx.select().from(units).orderBy(asc(units.subject), asc(units.title));
  const ids = us.map((u) => u.id);
  const ul = ids.length ? await tx.select().from(unitLessons).where(inArray(unitLessons.unitId, ids)) : [];
  const as = ids.length
    ? await tx
        .select({ a: unitAssignments, childName: children.name, colour: children.colour })
        .from(unitAssignments)
        .innerJoin(children, eq(children.id, unitAssignments.childId))
        .where(inArray(unitAssignments.unitId, ids))
    : [];
  const progress = await assignmentProgress(tx, as.map((x) => x.a.id));
  return us.map((u) => ({
    ...u,
    lessonCount: ul.filter((x) => x.unitId === u.id).length,
    assignments: as.filter((x) => x.a.unitId === u.id).map((x) => ({ ...x.a, childName: x.childName, colour: x.colour, ...progress.get(x.a.id) })),
  }));
}

export async function assignmentProgress(tx: Tx, assignmentIds: string[]) {
  const out = new Map<string, { done: number; planned: number; first?: string; last?: string; next?: string }>();
  if (!assignmentIds.length) return out;
  const rows = await tx
    .select({ a: scheduledLessons.unitAssignmentId, status: scheduledLessons.status, date: days.date })
    .from(scheduledLessons)
    .innerJoin(days, eq(days.id, scheduledLessons.dayId))
    .where(inArray(scheduledLessons.unitAssignmentId, assignmentIds))
    .orderBy(asc(days.date));
  const today = new Date().toISOString().slice(0, 10);
  for (const r of rows) {
    const p = out.get(r.a!) ?? { done: 0, planned: 0 };
    if (r.status === "done" || r.status === "skipped") p.done++;
    else p.planned++;
    p.first ??= r.date;
    p.last = r.date;
    if (r.status === "planned" && r.date >= today && !p.next) p.next = r.date;
    out.set(r.a!, p);
  }
  return out;
}

export async function unitDetail(tx: Tx, unitId: string) {
  const [u] = await tx.select().from(units).where(eq(units.id, unitId));
  if (!u) return null;
  const ls = await tx
    .select({ position: unitLessons.position, lesson: lessons })
    .from(unitLessons)
    .innerJoin(lessons, eq(lessons.id, unitLessons.lessonId))
    .where(eq(unitLessons.unitId, unitId))
    .orderBy(asc(unitLessons.position));
  const library = await tx.select({ id: lessons.id, title: lessons.title }).from(lessons).where(and(eq(lessons.subject, u.subject), eq(lessons.archived, false))).orderBy(asc(lessons.title));
  const as = await tx
    .select({ a: unitAssignments, childName: children.name, colour: children.colour })
    .from(unitAssignments)
    .innerJoin(children, eq(children.id, unitAssignments.childId))
    .where(eq(unitAssignments.unitId, unitId));
  const progress = await assignmentProgress(tx, as.map((x) => x.a.id));
  return { unit: u, lessons: ls, library, assignments: as.map((x) => ({ ...x.a, childName: x.childName, colour: x.colour, ...progress.get(x.a.id) })) };
}

// Removes planned, untouched lessons of these assignments. Taught ones stay on the record.
export async function unplanAssignments(tx: Tx, assignmentIds: string[]) {
  if (!assignmentIds.length) return;
  const rows = await tx
    .select({ id: scheduledLessons.id, status: scheduledLessons.status, dayStatus: days.status })
    .from(scheduledLessons)
    .innerJoin(days, eq(days.id, scheduledLessons.dayId))
    .where(inArray(scheduledLessons.unitAssignmentId, assignmentIds));
  const ids = rows.filter((r) => r.status === "planned" && r.dayStatus !== "in_progress" && r.dayStatus !== "done").map((r) => r.id);
  if (ids.length) await tx.delete(scheduledLessons).where(inArray(scheduledLessons.id, ids));
}
