import { and, asc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { days, devices, evidence, events, lessons, scheduledLessons, units, unitAssignments } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { liveEvents } from "@/activities/scoring";
import { addDays, mondayOf, type ISODate } from "./dates";
import { missedCount } from "./planner";

export type LessonLine = {
  scheduledId: string;
  dayId: string;
  date: ISODate;
  startsAt: string | null;
  status: string;
  title: string;
  subject: string;
  unit: string | null;
  unitId: string | null;
  also: string[];
};

export async function lessonsBetween(tx: Tx, childId: string, from: ISODate, to: ISODate): Promise<LessonLine[]> {
  const rows = await tx
    .select({
      scheduledId: scheduledLessons.id,
      dayId: days.id,
      date: days.date,
      startsAt: scheduledLessons.startsAt,
      status: scheduledLessons.status,
      title: lessons.title,
      subject: lessons.subject,
      unit: units.title,
      unitId: units.id,
      also: lessons.alsoSubjects,
    })
    .from(scheduledLessons)
    .innerJoin(days, eq(days.id, scheduledLessons.dayId))
    .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
    .leftJoin(unitAssignments, eq(unitAssignments.id, scheduledLessons.unitAssignmentId))
    .leftJoin(units, eq(units.id, unitAssignments.unitId))
    .where(and(eq(scheduledLessons.childId, childId), gte(days.date, from), lte(days.date, to)))
    .orderBy(asc(days.date), asc(scheduledLessons.position));
  return rows.map((r) => ({ ...r, startsAt: r.startsAt?.slice(0, 5) ?? null }));
}

export async function childToday(tx: Tx, childId: string, today: ISODate) {
  const week = mondayOf(today);
  const lines = await lessonsBetween(tx, childId, week, addDays(today, 60));
  const todays = lines.filter((l) => l.date === today);
  const nextDate = lines.find((l) => l.date > today)?.date;
  const thisWeek = lines.filter((l) => l.date <= addDays(week, 6));
  const screens = await tx.select({ id: devices.id }).from(devices).where(and(eq(devices.childId, childId), isNull(devices.revokedAt)));
  return {
    todays,
    dayId: todays[0]?.dayId ?? null,
    next: nextDate ? lines.filter((l) => l.date === nextDate) : [],
    week: { done: thisWeek.filter((l) => l.status === "done").length, total: thisWeek.length },
    missed: await missedCount(tx, childId, today),
    screens: screens.length,
  };
}

export async function lessonResults(tx: Tx, scheduledIds: string[]) {
  const out = new Map<string, { right: number; total: number; photos: number }>();
  if (!scheduledIds.length) return out;
  const ev = liveEvents(
    await tx.select().from(events).where(inArray(events.scheduledLessonId, scheduledIds)).orderBy(asc(events.id)),
  );
  const seen = new Set<string>();
  for (const e of ev) {
    if (!e.scheduledLessonId || e.correct == null || !["answer", "mark", "written"].includes(e.kind)) continue;
    const k = `${e.scheduledLessonId}|${e.activityId}|${e.item}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const r = out.get(e.scheduledLessonId) ?? { right: 0, total: 0, photos: 0 };
    r.total++;
    if (e.correct) r.right++;
    out.set(e.scheduledLessonId, r);
  }
  const photos = await tx
    .select({ id: evidence.scheduledLessonId })
    .from(evidence)
    .where(inArray(evidence.scheduledLessonId, scheduledIds));
  for (const p of photos) {
    if (!p.id) continue;
    const r = out.get(p.id) ?? { right: 0, total: 0, photos: 0 };
    r.photos++;
    out.set(p.id, r);
  }
  return out;
}
