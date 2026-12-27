import { and, eq, inArray, isNull, max, or } from "drizzle-orm";
import { children, days, events, lessons, scheduledLessons, unitLessons } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import type { Lesson } from "@/activities/schema";
import { lessonFields } from "@/lib/days";
import { lessonRow } from "@/lib/packs";
import type { ISODate } from "./dates";

// Days with work on them keep the lesson as it was taught.
export async function saveLesson(tx: Tx, householdId: string, id: string | null, lesson: Lesson): Promise<string | null> {
  const [old] = id ? await tx.select().from(lessons).where(eq(lessons.id, id)) : [];
  if (id && !old) return null;
  const { sourcePack, ...values } = lessonRow(householdId, lesson, old?.sourcePack ?? null);
  // Built-in lessons are shared, so editing one makes your own copy.
  if (!old || old.householdId === null) {
    const [row] = await tx.insert(lessons).values({ ...values, sourcePack }).returning({ id: lessons.id });
    return row.id;
  }
  const worked = tx.select({ id: events.scheduledLessonId }).from(events).where(eq(events.lessonId, old.id));
  await tx
    .update(scheduledLessons)
    .set({ snapshot: lessonFields(old) })
    .where(and(eq(scheduledLessons.lessonId, old.id), isNull(scheduledLessons.snapshot), or(eq(scheduledLessons.status, "done"), inArray(scheduledLessons.id, worked))));
  await tx
    .update(lessons)
    .set({ ...values, version: old.version + 1, updatedAt: new Date() })
    .where(eq(lessons.id, old.id));
  return old.id;
}

// Deletes a lesson, or just hides it if past days used it. One still in the plan is left alone.
export async function deleteLesson(tx: Tx, id: string): Promise<"deleted" | "hidden" | "planned" | "missing"> {
  const [l] = await tx.select().from(lessons).where(eq(lessons.id, id));
  if (!l || l.householdId === null) return "missing";
  const uses = await tx.select({ status: scheduledLessons.status }).from(scheduledLessons).where(eq(scheduledLessons.lessonId, id));
  if (uses.some((u) => u.status === "planned")) return "planned";
  await tx.delete(unitLessons).where(eq(unitLessons.lessonId, id));
  if (uses.length === 0) {
    await tx.delete(lessons).where(eq(lessons.id, id));
    return "deleted";
  }
  await tx.update(lessons).set({ archived: true, updatedAt: new Date() }).where(eq(lessons.id, id));
  return "hidden";
}

export async function putOnDay(tx: Tx, householdId: string, input: { lessonId: string; childId: string; date: ISODate; startsAt: string | null }): Promise<string | null> {
  const [l] = await tx.select({ id: lessons.id }).from(lessons).where(eq(lessons.id, input.lessonId));
  const [c] = await tx.select({ id: children.id }).from(children).where(eq(children.id, input.childId));
  if (!l || !c) return null;
  let [day] = await tx.select({ id: days.id }).from(days).where(and(eq(days.childId, c.id), eq(days.date, input.date)));
  if (!day) [day] = await tx.insert(days).values({ householdId, childId: c.id, date: input.date, schedule: [] }).returning({ id: days.id });
  const [{ m }] = await tx.select({ m: max(scheduledLessons.position) }).from(scheduledLessons).where(eq(scheduledLessons.dayId, day.id));
  await tx.insert(scheduledLessons).values({ householdId, childId: c.id, dayId: day.id, lessonId: l.id, startsAt: input.startsAt, position: (m ?? -1) + 1 });
  return day.id;
}
