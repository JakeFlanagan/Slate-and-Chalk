"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, max } from "drizzle-orm";
import { z } from "zod";
import { blockTemplates, children, lessons, schoolYears, scheduledLessons, terms, timetableSlots, timetables, unitAssignments, unitLessons, units } from "@/db/schema";
import { withHousehold, type Tx } from "@/db/tenant";
import { MAX_YEAR_DAYS, SUBJECTS } from "@/activities/schema";
import { SUBJECT_NAMES } from "@/activities/subjects";
import { audit } from "@/lib/audit";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { daysBetween } from "@/plan/dates";
import { canEdit } from "@/lib/roles";
import { dateField, formObject } from "@/lib/validation";
import { childTimetable, reflow, setDaySkipped } from "@/plan/planner";
import { typicalEnglishYear } from "@/plan/terms";
import { clash, fromMin, toMin, validBlock } from "@/plan/timetable";
import { unplanAssignments } from "@/plan/units";
import { suggestedWeek } from "@/plan/presets";
import { keyStageOf } from "@/activities/requirements";
import type { FormState } from "@/components/forms";

async function editor() {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) throw new Error("Viewers can't change the plan.");
  return { ...ctx, today: todayIn(ctx.settings.timezone) };
}

async function reflowAll(tx: Tx, householdId: string, today: string) {
  const kids = await tx.select({ id: children.id }).from(children).where(eq(children.archived, false));
  for (const k of kids) await reflow(tx, householdId, k.id, today);
}

const done = () => revalidatePath("/app", "layout");

export async function skipDay(childId: string, date: string, skipped: boolean) {
  const ctx = await editor();
  dateField.parse(date);
  await withHousehold(ctx.householdId, async (tx) => {
    await setDaySkipped(tx, ctx.householdId, childId, date, skipped, ctx.today);
    await audit(tx, ctx.householdId, ctx.user.id, skipped ? "day.skipped" : "day.unskipped", childId, { date });
  });
  done();
}

export async function pushAlong(childId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const r = await reflow(tx, ctx.householdId, childId, ctx.today);
    await audit(tx, ctx.householdId, ctx.user.id, "plan.pushed_along", childId, { moved: r.moved });
  });
  done();
}

export async function setLessonStatus(scheduledId: string, status: "planned" | "done" | "skipped") {
  const ctx = await editor();
  z.enum(["planned", "done", "skipped"]).parse(status);
  await withHousehold(ctx.householdId, async (tx) => {
    const [sl] = await tx.select().from(scheduledLessons).where(eq(scheduledLessons.id, scheduledId));
    if (!sl) return;
    await tx
      .update(scheduledLessons)
      .set({ status, finishedAt: status === "done" ? new Date() : null })
      .where(eq(scheduledLessons.id, scheduledId));
    await reflow(tx, ctx.householdId, sl.childId, ctx.today);
  });
  done();
}

export async function addTypicalYear(startYear: number) {
  const ctx = await editor();
  z.number().int().min(2000).max(2100).parse(startYear);
  const y = typicalEnglishYear(startYear);
  await withHousehold(ctx.householdId, async (tx) => {
    const [exists] = await tx.select({ id: schoolYears.id }).from(schoolYears).where(eq(schoolYears.label, y.label));
    if (exists) return;
    const [row] = await tx.insert(schoolYears).values({ householdId: ctx.householdId, label: y.label, startsOn: y.startsOn, endsOn: y.endsOn }).returning();
    await tx.insert(terms).values(y.terms.map((t, i) => ({ householdId: ctx.householdId, schoolYearId: row.id, ...t, sort: i })));
    await reflowAll(tx, ctx.householdId, ctx.today);
  });
  done();
}

export async function saveYear(yearId: string, _: FormState, formData: FormData): Promise<FormState> {
  const ctx = await editor();
  const f = formObject(formData);
  const ids = formData.getAll("termId").map(String);
  const rows = ids.map((id) => ({
    id,
    name: (f[`name:${id}`] ?? "").trim().slice(0, 60),
    kind: f[`kind:${id}`] === "holiday" ? ("holiday" as const) : ("half_term" as const),
    startsOn: f[`start:${id}`],
    endsOn: f[`end:${id}`],
    remove: f[`remove:${id}`] === "on",
  }));
  const keep = rows.filter((r) => !r.remove && (r.id !== "new" || (r.name && r.startsOn)));
  for (const r of keep) {
    if (!r.name || !dateField.safeParse(r.startsOn).success || !dateField.safeParse(r.endsOn).success || r.endsOn < r.startsOn)
      return { message: `Check "${r.name || "the new holiday"}". It needs a name, a first day and a last day, and the last day can't come before the first.` };
  }
  const start = f.yearStart;
  const end = f.yearEnd;
  if (!dateField.safeParse(start).success || !dateField.safeParse(end).success || end <= start) return { message: "The school year needs a first day and a last day, in that order." };
  if (daysBetween(start, end) > MAX_YEAR_DAYS) return { message: "A school year can't be longer than 400 days. Check the first and last day." };
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.update(schoolYears).set({ label: (f.label ?? "").trim().slice(0, 40) || "School year", startsOn: start, endsOn: end }).where(eq(schoolYears.id, yearId));
    for (const r of rows) {
      if (r.id === "new") continue;
      if (r.remove) await tx.delete(terms).where(eq(terms.id, r.id));
    }
    keep.sort((a, b) => a.startsOn.localeCompare(b.startsOn));
    for (const [i, r] of keep.entries()) {
      const values = { name: r.name, kind: r.kind, startsOn: r.startsOn, endsOn: r.endsOn, sort: i };
      if (r.id === "new") await tx.insert(terms).values({ householdId: ctx.householdId, schoolYearId: yearId, ...values });
      else await tx.update(terms).set(values).where(eq(terms.id, r.id));
    }
    await reflowAll(tx, ctx.householdId, ctx.today);
    await audit(tx, ctx.householdId, ctx.user.id, "year.updated", yearId);
  });
  done();
  return { ok: true, message: "Saved. The calendar has been updated." };
}

export async function deleteYear(yearId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.delete(schoolYears).where(eq(schoolYears.id, yearId));
    await reflowAll(tx, ctx.householdId, ctx.today);
  });
  done();
}

export async function deleteSlot(childId: string, slotId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.delete(timetableSlots).where(eq(timetableSlots.id, slotId));
    await reflow(tx, ctx.householdId, childId, ctx.today);
  });
  done();
}

export async function applyPreset(childId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const [child] = await tx.select({ schoolYear: children.schoolYear, dateOfBirth: children.dateOfBirth }).from(children).where(eq(children.id, childId)).limit(1);
    if (!child) throw new Error("That child isn't in this household.");
    const week = suggestedWeek(keyStageOf(child, new Date(`${ctx.today}T00:00:00Z`), ctx.settings.region));
    const { timetable } = await childTimetable(tx, ctx.householdId, childId, true);
    await tx.delete(timetableSlots).where(eq(timetableSlots.timetableId, timetable!.id));
    await tx.insert(timetableSlots).values(
      week.flatMap((s) =>
        s.days.map((d) => ({
          householdId: ctx.householdId,
          timetableId: timetable!.id,
          weekday: d,
          startsAt: s.at,
          minutes: s.min,
          kind: s.kind,
          subject: s.subject ?? null,
          label: s.label ?? null,
        })),
      ),
    );
    await reflow(tx, ctx.householdId, childId, ctx.today);
  });
  done();
}

export async function copyTimetable(fromChildId: string, toChildId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const from = await childTimetable(tx, ctx.householdId, fromChildId);
    const { timetable } = await childTimetable(tx, ctx.householdId, toChildId, true);
    await tx.delete(timetableSlots).where(eq(timetableSlots.timetableId, timetable!.id));
    if (from.slots.length)
      await tx.insert(timetableSlots).values(
        from.slots.map((s) => ({
          householdId: ctx.householdId,
          timetableId: timetable!.id,
          weekday: s.weekday,
          startsAt: s.startsAt,
          minutes: s.minutes,
          kind: s.kind,
          subject: s.subject,
          label: s.label,
          colour: s.colour,
          alsoSubjects: s.alsoSubjects,
        })),
      );
    await reflow(tx, ctx.householdId, toChildId, ctx.today);
  });
  done();
}

const unitForm = z.object({ subject: z.enum(SUBJECTS), title: z.string().trim().min(1, "Give the unit a name").max(120), description: z.string().trim().max(1000).optional() });

export async function createUnitAction(_: FormState, formData: FormData): Promise<FormState> {
  const ctx = await editor();
  const parsed = unitForm.safeParse(formObject(formData));
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const id = await withHousehold(ctx.householdId, async (tx) => {
    const [u] = await tx
      .insert(units)
      .values({ householdId: ctx.householdId, subject: parsed.data.subject, title: parsed.data.title, description: parsed.data.description || null })
      .returning({ id: units.id });
    return u.id;
  });
  done();
  redirect(`/app/plan/units/${id}`);
}

async function affectedChildren(tx: Tx, unitId: string) {
  return (await tx.select({ childId: unitAssignments.childId }).from(unitAssignments).where(eq(unitAssignments.unitId, unitId))).map((r) => r.childId);
}

export async function addLessonToUnit(unitId: string, formData: FormData) {
  const ctx = await editor();
  const lessonId = String(formData.get("lessonId") ?? "");
  if (!lessonId) return;
  await withHousehold(ctx.householdId, async (tx) => {
    const [l] = await tx.select({ id: lessons.id }).from(lessons).where(eq(lessons.id, lessonId));
    if (!l) return;
    const [{ m }] = await tx.select({ m: max(unitLessons.position) }).from(unitLessons).where(eq(unitLessons.unitId, unitId));
    await tx.insert(unitLessons).values({ householdId: ctx.householdId, unitId, lessonId, position: (m ?? -1) + 1 });
    for (const c of await affectedChildren(tx, unitId)) await reflow(tx, ctx.householdId, c, ctx.today);
  });
  done();
}

// Positions are part of the key, so rows are moved out of the way first.
async function reorder(tx: Tx, unitId: string, order: number[]) {
  for (const p of order) await tx.update(unitLessons).set({ position: p + 10_000 }).where(and(eq(unitLessons.unitId, unitId), eq(unitLessons.position, p)));
  for (const [k, p] of order.entries()) await tx.update(unitLessons).set({ position: k }).where(and(eq(unitLessons.unitId, unitId), eq(unitLessons.position, p + 10_000)));
}

const positions = async (tx: Tx, unitId: string) =>
  (await tx.select({ position: unitLessons.position }).from(unitLessons).where(eq(unitLessons.unitId, unitId)).orderBy(asc(unitLessons.position))).map((r) => r.position);

export async function moveUnitLesson(unitId: string, position: number, dir: -1 | 1) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const order = await positions(tx, unitId);
    const i = order.indexOf(position);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    await reorder(tx, unitId, order);
    for (const c of await affectedChildren(tx, unitId)) await reflow(tx, ctx.householdId, c, ctx.today);
  });
  done();
}

export async function removeUnitLesson(unitId: string, position: number) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    await tx.delete(unitLessons).where(and(eq(unitLessons.unitId, unitId), eq(unitLessons.position, position)));
    await reorder(tx, unitId, await positions(tx, unitId));
    for (const c of await affectedChildren(tx, unitId)) await reflow(tx, ctx.householdId, c, ctx.today);
  });
  done();
}

export async function deleteUnit(unitId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const kids = await affectedChildren(tx, unitId);
    const assignIds = (await tx.select({ id: unitAssignments.id }).from(unitAssignments).where(eq(unitAssignments.unitId, unitId))).map((a) => a.id);
    await unplanAssignments(tx, assignIds);
    await tx.delete(units).where(eq(units.id, unitId));
    for (const c of kids) await reflow(tx, ctx.householdId, c, ctx.today);
  });
  done();
}

const assignForm = z.object({ childId: z.string().uuid(), startsOn: dateField });

export async function assignUnit(unitId: string, _: FormState, formData: FormData): Promise<FormState> {
  const ctx = await editor();
  const parsed = assignForm.safeParse(formObject(formData));
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const r = await withHousehold(ctx.householdId, async (tx) => {
    const [c] = await tx.select({ id: children.id }).from(children).where(eq(children.id, parsed.data.childId));
    const [u] = await tx.select({ id: units.id }).from(units).where(eq(units.id, unitId));
    if (!c || !u) return null;
    await tx.insert(unitAssignments).values({ householdId: ctx.householdId, childId: c.id, unitId, startsOn: parsed.data.startsOn });
    const res = await reflow(tx, ctx.householdId, c.id, ctx.today);
    await audit(tx, ctx.householdId, ctx.user.id, "unit.assigned", unitId, { childId: c.id, startsOn: parsed.data.startsOn });
    return res;
  });
  done();
  if (!r) return { message: "That child or unit wasn't found." };
  const missing = r.unplaced.reduce((n, u) => n + u.lessons, 0);
  return missing
    ? { message: `Added, but ${missing} ${missing === 1 ? "lesson" : "lessons"} didn't fit. Check your timetable has a time for this subject, and that the school year runs long enough.` }
    : { ok: true, message: "Added to the calendar." };
}

export async function unassign(assignmentId: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, async (tx) => {
    const [a] = await tx.select().from(unitAssignments).where(eq(unitAssignments.id, assignmentId));
    if (!a) return;
    await unplanAssignments(tx, [assignmentId]);
    await tx.delete(unitAssignments).where(eq(unitAssignments.id, assignmentId));
    await reflow(tx, ctx.householdId, a.childId, ctx.today);
  });
  done();
}

const templateForm = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["lesson", "break", "routine"]),
  subject: z.enum(SUBJECTS).optional(),
  label: z.string().trim().min(1, "Give the block a name").max(60),
  minutes: z.coerce.number().int().min(5, "At least 5 minutes").max(480, "At most 8 hours"),
  colour: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
  also: z.array(z.enum(SUBJECTS)).max(6),
});

export async function saveTemplate(_: FormState, formData: FormData): Promise<FormState> {
  const ctx = await editor();
  const raw = formObject(formData);
  const parsed = templateForm.safeParse({
    ...raw,
    id: raw.id || undefined,
    subject: raw.kind === "lesson" ? raw.subject : undefined,
    colour: raw.colour || undefined,
    also: formData.getAll("also").map(String),
  });
  if (!parsed.success) return { message: parsed.error.issues[0].message };
  const d = parsed.data;
  if (d.kind === "lesson" && !d.subject) return { message: "Pick the subject, so units know where to go." };
  const values = { kind: d.kind, subject: d.subject ?? null, label: d.label, minutes: d.minutes, colour: d.colour ?? null, alsoSubjects: d.also.filter((s) => s !== d.subject) };
  await withHousehold(ctx.householdId, async (tx) => {
    if (d.id) await tx.update(blockTemplates).set(values).where(eq(blockTemplates.id, d.id));
    else {
      const [{ m }] = await tx.select({ m: max(blockTemplates.sort) }).from(blockTemplates);
      await tx.insert(blockTemplates).values({ householdId: ctx.householdId, ...values, sort: (m ?? 0) + 1 });
    }
  });
  done();
  return { ok: true, message: d.id ? "Saved." : `"${d.label}" added. Drag it onto the week.` };
}

export async function deleteTemplate(id: string) {
  const ctx = await editor();
  await withHousehold(ctx.householdId, (tx) => tx.delete(blockTemplates).where(eq(blockTemplates.id, id)));
  done();
}

const realWeekday = (d: number) => Number.isInteger(d) && d >= 1 && d <= 7;

type BlockResult = { ok?: true; id?: string; error?: string };

async function blocksOf(tx: Tx, householdId: string, childId: string) {
  const { timetable, slots } = await childTimetable(tx, householdId, childId, true);
  return { timetable: timetable!, blocks: slots.map((s) => ({ ...s, startsAt: s.startsAt.slice(0, 5) })) };
}

function clashMessage(other: { startsAt: string; minutes: number; label: string | null; subject: string | null }) {
  const name = other.label || (other.subject ? (SUBJECT_NAMES[other.subject] ?? other.subject) : "another block");
  return `That overlaps ${name} (${other.startsAt}–${fromMin(toMin(other.startsAt) + other.minutes)}).`;
}

export async function placeBlock(childId: string, templateId: string, weekday: number, startsAt: string): Promise<BlockResult> {
  const ctx = await editor();
  if (!realWeekday(weekday)) return { error: "Pick a day." };
  return withHousehold(ctx.householdId, async (tx) => {
    const [t] = await tx.select().from(blockTemplates).where(eq(blockTemplates.id, templateId));
    if (!t) return { error: "That block no longer exists." };
    const bad = validBlock({ startsAt, minutes: t.minutes });
    if (bad) return { error: bad };
    const { timetable, blocks } = await blocksOf(tx, ctx.householdId, childId);
    const hit = clash(blocks, { weekday, startsAt, minutes: t.minutes });
    if (hit) return { error: clashMessage(hit as (typeof blocks)[number]) };
    const [row] = await tx
      .insert(timetableSlots)
      .values({
        householdId: ctx.householdId,
        timetableId: timetable.id,
        weekday,
        startsAt,
        minutes: t.minutes,
        kind: t.kind,
        subject: t.subject,
        label: t.kind === "lesson" && t.label === SUBJECT_NAMES[t.subject ?? ""] ? null : t.label,
        colour: t.colour,
        alsoSubjects: t.alsoSubjects,
      })
      .returning({ id: timetableSlots.id });
    await reflow(tx, ctx.householdId, childId, ctx.today);
    return { ok: true as const, id: row.id };
  }).finally(done);
}

export async function updateBlock(
  childId: string,
  slotId: string,
  patch: { weekday: number; startsAt: string; minutes: number; label?: string | null; also?: string[] },
): Promise<BlockResult> {
  const ctx = await editor();
  const bad = validBlock(patch);
  if (bad) return { error: bad };
  if (!realWeekday(patch.weekday)) return { error: "Pick a day." };
  return withHousehold(ctx.householdId, async (tx) => {
    const { blocks } = await blocksOf(tx, ctx.householdId, childId);
    const me = blocks.find((b) => b.id === slotId);
    if (!me) return { error: "That block has gone. Refresh the page." };
    const hit = clash(blocks, { id: slotId, weekday: patch.weekday, startsAt: patch.startsAt, minutes: patch.minutes });
    if (hit) return { error: clashMessage(hit as (typeof blocks)[number]) };
    const label = patch.label === undefined ? me.label : patch.label?.trim().slice(0, 60) || null;
    if (me.kind !== "lesson" && !label) return { error: "Breaks and routines need a name." };
    const also = patch.also === undefined ? me.alsoSubjects : patch.also.filter((s) => (SUBJECTS as readonly string[]).includes(s) && s !== me.subject).slice(0, 6);
    await tx
      .update(timetableSlots)
      .set({ weekday: patch.weekday, startsAt: patch.startsAt, minutes: patch.minutes, label, alsoSubjects: also })
      .where(eq(timetableSlots.id, slotId));
    await reflow(tx, ctx.householdId, childId, ctx.today);
    return { ok: true as const };
  }).finally(done);
}

export async function copyDay(childId: string, from: number, to: number[]): Promise<BlockResult> {
  const ctx = await editor();
  const targets = [...new Set(to)].filter((d) => realWeekday(d) && d !== from);
  if (!targets.length) return { error: "Pick the days to copy to." };
  return withHousehold(ctx.householdId, async (tx) => {
    const { timetable, blocks } = await blocksOf(tx, ctx.householdId, childId);
    const source = blocks.filter((b) => b.weekday === from);
    await tx.delete(timetableSlots).where(and(eq(timetableSlots.timetableId, timetable.id), inArray(timetableSlots.weekday, targets)));
    const rows = targets.flatMap((d) =>
      source.map((b) => ({
        householdId: ctx.householdId,
        timetableId: timetable.id,
        weekday: d,
        startsAt: b.startsAt,
        minutes: b.minutes,
        kind: b.kind,
        subject: b.subject,
        label: b.label,
        colour: b.colour,
        alsoSubjects: b.alsoSubjects,
      })),
    );
    if (rows.length) await tx.insert(timetableSlots).values(rows);
    await reflow(tx, ctx.householdId, childId, ctx.today);
    return { ok: true as const };
  }).finally(done);
}

export async function setDayHours(childId: string, start: string, end: string): Promise<BlockResult> {
  const ctx = await editor();
  if (!/^([01]\d|2[0-3]):00$/.test(start) || !/^([01]\d|2[0-3]):00$/.test(end) || toMin(end) - toMin(start) < 180)
    return { error: "Choose a start and an end at least three hours apart." };
  await withHousehold(ctx.householdId, async (tx) => {
    const { timetable } = await childTimetable(tx, ctx.householdId, childId, true);
    await tx.update(timetables).set({ dayStart: start, dayEnd: end }).where(eq(timetables.id, timetable!.id));
  });
  done();
  return { ok: true };
}
