import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { children, days, events, lessons, schoolYears, scheduledLessons, terms, timetableSlots, timetables, unitAssignments, unitLessons } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { addDays, weekday, type ISODate } from "./dates";
import { plan, type Assignment, type Slot } from "./scheduler";
import { openOn } from "./terms";
import { SUBJECT_NAMES } from "@/activities/subjects";

// Reflow lays each unit's remaining lessons into the timetable from today. Lessons already taught,
// started, or put on a day by hand stay where they are.
export const SUBJECT_LABEL = SUBJECT_NAMES;

export async function loadYears(tx: Tx) {
  const ys = await tx.select().from(schoolYears).orderBy(asc(schoolYears.startsOn));
  const ts = ys.length ? await tx.select().from(terms).where(inArray(terms.schoolYearId, ys.map((y) => y.id))).orderBy(asc(terms.startsOn)) : [];
  return ys.map((y) => ({ ...y, terms: ts.filter((t) => t.schoolYearId === y.id) }));
}

export async function childTimetable(tx: Tx, householdId: string, childId: string, create = false) {
  let [tt] = await tx.select().from(timetables).where(eq(timetables.childId, childId)).limit(1);
  if (!tt && create) [tt] = await tx.insert(timetables).values({ householdId, childId, name: "Weekly timetable" }).returning();
  const slots = tt ? await tx.select().from(timetableSlots).where(eq(timetableSlots.timetableId, tt.id)).orderBy(asc(timetableSlots.weekday), asc(timetableSlots.startsAt)) : [];
  return { timetable: tt ?? null, slots };
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

function scheduleFor(slots: { weekday: number; startsAt: string; minutes: number; kind: string; subject: string | null; label: string | null }[], date: ISODate) {
  return slots
    .filter((s) => s.weekday === weekday(date))
    .map((s) => ({ at: hhmm(s.startsAt)!, label: s.label || (s.subject ? SUBJECT_LABEL[s.subject] ?? s.subject : "Break"), minutes: s.minutes }));
}

type Row = {
  id: string;
  dayId: string;
  date: string;
  dayStatus: string;
  lessonId: string;
  subject: string;
  slotId: string | null;
  startsAt: string | null;
  status: string;
  assignmentId: string | null;
  hasEvents: boolean;
};

async function childRows(tx: Tx, childId: string): Promise<Row[]> {
  const rows = await tx
    .select({
      id: scheduledLessons.id,
      dayId: days.id,
      date: days.date,
      dayStatus: days.status,
      lessonId: scheduledLessons.lessonId,
      subject: lessons.subject,
      slotId: scheduledLessons.slotId,
      startsAt: scheduledLessons.startsAt,
      status: scheduledLessons.status,
      assignmentId: scheduledLessons.unitAssignmentId,
    })
    .from(scheduledLessons)
    .innerJoin(days, eq(days.id, scheduledLessons.dayId))
    .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
    .where(eq(scheduledLessons.childId, childId));
  const ids = rows.map((r) => r.id);
  const withEvents = ids.length
    ? new Set(
        (await tx.selectDistinct({ id: events.scheduledLessonId }).from(events).where(and(isNotNull(events.scheduledLessonId), inArray(events.scheduledLessonId, ids)))).map(
          (e) => e.id,
        ),
      )
    : new Set<string | null>();
  return rows.map((r) => ({ ...r, hasEvents: withEvents.has(r.id) }));
}

// A planned unit lesson nobody has started can be moved; everything else stays put.
const movable = (r: Row) =>
  r.assignmentId != null && r.status === "planned" && (r.dayStatus === "planned" || r.dayStatus === "skipped") && !r.hasEvents;

export async function missedCount(tx: Tx, childId: string, today: ISODate): Promise<number> {
  return (await childRows(tx, childId)).filter((r) => movable(r) && r.date < today).length;
}

export type ReflowResult = { placed: number; moved: number; unplaced: { unit: string; lessons: number }[] };

export async function reflow(tx: Tx, householdId: string, childId: string, today: ISODate): Promise<ReflowResult> {
  // Two people changing one child's plan at once would otherwise place the same lessons twice.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${childId}))`);
  const { slots } = await childTimetable(tx, householdId, childId);
  const lessonSlots: Slot[] = slots
    .filter((s) => s.kind === "lesson" && s.subject)
    .map((s) => ({ id: s.id, weekday: s.weekday, startsAt: hhmm(s.startsAt)!, minutes: s.minutes, subject: s.subject! }));
  const years = await loadYears(tx);
  const dayRows = await tx.select().from(days).where(eq(days.childId, childId));
  const closedDays = new Set(dayRows.filter((d) => d.status !== "planned").map((d) => d.date));

  const rows = await childRows(tx, childId);
  const locked = rows.filter((r) => !movable(r));
  const move = rows.filter(movable);

  const occupied = new Set<string>();
  for (const r of locked) {
    if (r.slotId) occupied.add(`${r.date}|${r.slotId}`);
    else {
      const s =
        lessonSlots.find((x) => x.weekday === weekday(r.date) && x.subject === r.subject && x.startsAt === hhmm(r.startsAt)) ??
        lessonSlots.find((x) => x.weekday === weekday(r.date) && x.subject === r.subject && !occupied.has(`${r.date}|${x.id}`));
      if (s) occupied.add(`${r.date}|${s.id}`);
    }
  }

  const assigns = await tx
    .select({ id: unitAssignments.id, unitId: unitAssignments.unitId, startsOn: unitAssignments.startsOn, createdAt: unitAssignments.createdAt })
    .from(unitAssignments)
    .where(eq(unitAssignments.childId, childId))
    .orderBy(asc(unitAssignments.startsOn), asc(unitAssignments.createdAt));
  const ul = assigns.length
    ? await tx
        .select({ unitId: unitLessons.unitId, lessonId: unitLessons.lessonId, position: unitLessons.position, subject: lessons.subject })
        .from(unitLessons)
        .innerJoin(lessons, eq(lessons.id, unitLessons.lessonId))
        .where(inArray(unitLessons.unitId, [...new Set(assigns.map((a) => a.unitId))]))
        .orderBy(asc(unitLessons.position))
    : [];
  const unitNames = new Map<string, string>();
  const assignments: Assignment[] = assigns.map((a) => {
    const list = ul.filter((x) => x.unitId === a.unitId);
    // Lessons of this assignment that already happened (or are fixed) aren't placed again.
    const taken = new Map<string, number>();
    for (const r of locked) if (r.assignmentId === a.id) taken.set(r.lessonId, (taken.get(r.lessonId) ?? 0) + 1);
    const remaining: string[] = [];
    for (const x of list) {
      const n = taken.get(x.lessonId) ?? 0;
      if (n > 0) taken.set(x.lessonId, n - 1);
      else remaining.push(x.lessonId);
    }
    unitNames.set(a.id, a.unitId);
    return { id: a.id, subject: list[0]?.subject ?? "other", startsOn: a.startsOn, lessons: remaining };
  });

  const lastYearEnd = years.length ? years[years.length - 1].endsOn : null;
  const furthest = addDays(today, 3 * 366);
  const until = lastYearEnd && lastYearEnd > today ? (lastYearEnd < furthest ? lastYearEnd : furthest) : addDays(today, 365);
  const result = plan({
    slots: lessonSlots,
    assignments,
    from: today,
    until,
    occupied,
    isOpen: (d) => openOn(d, years) && !closedDays.has(d),
  });

  if (move.length) await tx.delete(scheduledLessons).where(inArray(scheduledLessons.id, move.map((r) => r.id)));
  const dayByDate = new Map(dayRows.map((d) => [d.date, d]));
  const touched = new Set<string>(move.map((r) => r.dayId));
  for (const p of result.placements) {
    let d = dayByDate.get(p.date);
    if (!d) {
      [d] = await tx.insert(days).values({ householdId, childId, date: p.date, schedule: scheduleFor(slots, p.date) }).returning();
      dayByDate.set(p.date, d);
    }
    touched.add(d.id);
    await tx.insert(scheduledLessons).values({
      householdId,
      childId,
      dayId: d.id,
      lessonId: p.lessonId,
      unitAssignmentId: p.assignmentId,
      slotId: p.slotId,
      startsAt: p.startsAt,
      position: 999,
    });
  }

  const [child] = await tx.select({ activeDayId: children.activeDayId }).from(children).where(eq(children.id, childId));
  for (const dayId of touched) {
    const ls = await tx
      .select({ id: scheduledLessons.id, startsAt: scheduledLessons.startsAt, position: scheduledLessons.position })
      .from(scheduledLessons)
      .where(eq(scheduledLessons.dayId, dayId))
      .orderBy(sql`${scheduledLessons.startsAt} nulls last`, asc(scheduledLessons.position));
    if (ls.length === 0) {
      const d = dayRows.find((x) => x.id === dayId) ?? [...dayByDate.values()].find((x) => x.id === dayId);
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(events).where(eq(events.dayId, dayId));
      if (d && d.status === "planned" && !d.notes && n === 0 && child?.activeDayId !== dayId) await tx.delete(days).where(eq(days.id, dayId));
      continue;
    }
    for (let i = 0; i < ls.length; i++) if (ls[i].position !== i) await tx.update(scheduledLessons).set({ position: i }).where(eq(scheduledLessons.id, ls[i].id));
  }

  const movedBack = move.filter((r) => r.date < today).length;
  return {
    placed: result.placements.length,
    moved: movedBack,
    unplaced: result.unplaced.map((u) => ({ unit: unitNames.get(u.assignmentId) ?? "", lessons: u.lessonIds.length })),
  };
}

export async function setDaySkipped(tx: Tx, householdId: string, childId: string, date: ISODate, skipped: boolean, today: ISODate) {
  const [d] = await tx.select().from(days).where(and(eq(days.childId, childId), eq(days.date, date)));
  if (d) {
    if (d.status === "in_progress" || d.status === "done") return { error: "That day already has work on it." };
    await tx.update(days).set({ status: skipped ? "skipped" : "planned" }).where(eq(days.id, d.id));
  } else if (skipped) {
    await tx.insert(days).values({ householdId, childId, date, status: "skipped" });
  }
  return reflow(tx, householdId, childId, today);
}
