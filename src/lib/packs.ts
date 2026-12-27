import { and, eq, inArray, sql } from "drizzle-orm";
import { children, days, events, lessons, objectives, schoolYears, scheduledLessons, terms, timetableSlots, unitAssignments, unitLessons, units } from "@/db/schema";
import { withHousehold, type Tx } from "@/db/tenant";
import { anyPackSchema, describePackErrors, fillLessonSubjects, type AnyPack, type Lesson, type UnitInput, type YearPack } from "@/activities/schema";
import { typicalEnglishYear } from "@/plan/terms";
import { schoolYearStarting } from "@/planning/year";
import { csvToYearPack } from "@/plan/csv";
import { readPlanWorkbook } from "@/planning/read";
import { childTimetable, loadYears, reflow } from "@/plan/planner";
import { audit } from "./audit";
import { curriculumPackSchema, type CurriculumPack } from "@/curriculum/schema";
import { saveCurriculum } from "@/curriculum/store";

export type ImportResult =
  | { ok: true; dayId?: string; lessons: number; units?: number; placed?: number; unplaced?: number; objectives?: number; alreadyThere?: number; timetable?: boolean; notes?: string[] }
  | { ok: false; errors: string[] };

type Parsed = { ok: true; pack: AnyPack | CurriculumPack; topUp?: boolean } | { ok: false; errors: string[] };

export function parseLessonFile(bytes: Uint8Array, filename: string): Parsed {
  if (/\.(xls|ods|numbers|docx?|pdf)$/i.test(filename)) return { ok: false, errors: ["The app can't read that kind of file. Save it as an Excel workbook (.xlsx) and try again."] };
  if (/\.zip$/i.test(filename)) return { ok: false, errors: ["Open the zip first, then choose the planning workbook inside it."] };
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    const r = parsePack(new TextDecoder().decode(bytes), filename);
    return r.ok ? { ...r, topUp: !/^\s*\{/.test(new TextDecoder().decode(bytes.subarray(0, 50))) } : r;
  }
  const r = readPlanWorkbook(bytes, filename.replace(/\.xlsx$/i, ""));
  if (!r.ok) return r;
  const v = anyPackSchema.safeParse(r.pack);
  return v.success ? { ok: true, pack: v.data, topUp: true } : { ok: false, errors: describePackErrors(v.error, r.pack) };
}

export function parsePack(text: string, filename = ""): { ok: true; pack: AnyPack | CurriculumPack } | { ok: false; errors: string[] } {
  if (/\.csv$/i.test(filename) || (!text.trimStart().startsWith("{") && text.includes(","))) {
    const r = csvToYearPack(text, filename.replace(/\.csv$/i, "") || undefined);
    if (!r.ok) return r;
    const v = anyPackSchema.safeParse(r.pack);
    return v.success ? { ok: true, pack: v.data } : { ok: false, errors: describePackErrors(v.error, r.pack) };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { ok: false, errors: [`This isn't valid JSON: ${(e as Error).message}`] };
  }
  if ((raw as { kind?: string } | null)?.kind === "curriculum") {
    const c = curriculumPackSchema.safeParse(raw);
    return c.success ? { ok: true, pack: c.data } : { ok: false, errors: describePackErrors(c.error, raw) };
  }
  const r = anyPackSchema.safeParse(fillLessonSubjects(raw));
  if (!r.success) return { ok: false, errors: describePackErrors(r.error, raw) };
  return { ok: true, pack: r.data };
}

export function lessonRow(householdId: string, l: Lesson, sourcePack: string | null) {
  return {
    householdId,
    subject: l.subject,
    title: l.title,
    aim: l.aim ?? null,
    needs: l.needs ?? null,
    warmUp: l.warmUp ?? null,
    teacherNotes: l.teacherNotes,
    activities: l.activities,
    alsoSubjects: l.also.filter((s) => s !== l.subject),
    objectiveCodes: l.objectives,
    minutes: l.minutes ?? null,
    sourcePack,
  };
}

// Puts a pack into the household's library and, for a day pack, onto the child's calendar.
// A day that already has answers logged is never overwritten.
export async function createUnit(tx: Tx, householdId: string, u: UnitInput, sourcePack: string): Promise<string> {
  const [unit] = await tx
    .insert(units)
    .values({ householdId, subject: u.subject, title: u.title, description: u.description ?? null, objectiveCodes: u.objectives })
    .returning({ id: units.id });
  await addToUnit(tx, householdId, unit.id, u.lessons, sourcePack);
  return unit.id;
}

async function addToUnit(tx: Tx, householdId: string, unitId: string, list: Lesson[], sourcePack: string) {
  const [{ last }] = await tx.select({ last: sql<number>`coalesce(max(${unitLessons.position}), -1)::int` }).from(unitLessons).where(eq(unitLessons.unitId, unitId));
  let position = last + 1;
  for (const l of list) {
    const [row] = await tx.insert(lessons).values(lessonRow(householdId, l, sourcePack)).returning({ id: lessons.id });
    await tx.insert(unitLessons).values({ householdId, unitId, lessonId: row.id, position: position++ });
  }
}

async function addYear(tx: Tx, householdId: string, y: NonNullable<YearPack["school_year"]>) {
  const [old] = await tx.select({ id: schoolYears.id }).from(schoolYears).where(eq(schoolYears.label, y.label));
  if (old) await tx.delete(schoolYears).where(eq(schoolYears.id, old.id));
  const [row] = await tx.insert(schoolYears).values({ householdId, label: y.label, startsOn: y.startsOn, endsOn: y.endsOn }).returning({ id: schoolYears.id });
  if (y.terms.length)
    await tx.insert(terms).values(y.terms.map((t, i) => ({ householdId, schoolYearId: row.id, name: t.name, kind: t.kind, startsOn: t.startsOn, endsOn: t.endsOn, sort: i })));
}

// For a planning workbook loaded more than once: leaves out lessons already in the child's plan and
// adds new ones to the end of a unit that's already there.
async function onlyNew(tx: Tx, childId: string, u: UnitInput, startsOn: string): Promise<{ lessons: Lesson[]; unitId?: string }> {
  const mine = await tx
    .select({ id: units.id, startsOn: unitAssignments.startsOn })
    .from(units)
    .innerJoin(unitAssignments, eq(unitAssignments.unitId, units.id))
    .where(and(eq(unitAssignments.childId, childId), eq(units.subject, u.subject), sql`lower(${units.title}) = lower(${u.title})`));
  if (!mine.length) return { lessons: u.lessons };
  const have = await tx
    .select({ title: lessons.title })
    .from(unitLessons)
    .innerJoin(lessons, eq(lessons.id, unitLessons.lessonId))
    .where(inArray(unitLessons.unitId, mine.map((m) => m.id)));
  const left = have.map((l) => l.title.toLowerCase());
  const fresh = u.lessons.filter((l) => {
    const at = left.indexOf(l.title.toLowerCase());
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
  return { lessons: fresh, unitId: mine.find((m) => m.startsOn === startsOn)?.id };
}

async function dropUnknownCodes(tx: Tx, pack: YearPack): Promise<string[]> {
  const codes = [...new Set(pack.units.flatMap((u) => u.lessons.flatMap((l) => l.objectives)))];
  if (!codes.length) return [];
  const known = new Set((await tx.select({ code: objectives.code }).from(objectives).where(inArray(objectives.code, codes))).map((o) => o.code));
  for (const u of pack.units) for (const l of u.lessons) l.objectives = l.objectives.filter((c) => known.has(c));
  return codes.filter((c) => !known.has(c));
}

async function importYear(tx: Tx, householdId: string, userId: string, pack: YearPack, childId: string | undefined, fallbackStart: string, today: string, topUp = false, replaceTimetable = false) {
  const notes: string[] = [];
  let ownYears = !topUp;
  if (topUp) {
    const unknown = await dropUnknownCodes(tx, pack);
    if (unknown.length) notes.push(`These curriculum codes aren't in the app, so they were left off: ${unknown.slice(0, 8).join(", ")}${unknown.length > 8 ? " and more" : ""}.`);
    const saved = await loadYears(tx);
    ownYears = !saved.some((y) => pack.school_year && y.startsOn <= pack.school_year.endsOn && y.endsOn >= pack.school_year.startsOn);
    if (pack.school_year && ownYears) {
      notes.push("Term dates were added too. Check them under Year and terms.");
      const now = typicalEnglishYear(schoolYearStarting(today));
      // With only next year saved, every day until then would count as a holiday.
      if (now.endsOn < pack.school_year.startsOn && now.endsOn >= today && !saved.some((y) => y.startsOn <= now.endsOn && y.endsOn >= now.startsOn)) await addYear(tx, householdId, now);
    }
  }
  const hasTimetable = topUp && childId ? (await childTimetable(tx, householdId, childId)).slots.length > 0 : false;
  const useTimetable = Boolean(pack.timetable && childId && (!topUp || !hasTimetable || replaceTimetable));
  if (topUp && useTimetable) notes.push("The timetable from the workbook was loaded too.");
  if (pack.school_year && ownYears) {
    await addYear(tx, householdId, pack.school_year);
  }
  if (useTimetable && pack.timetable && childId) {
    const { timetable } = await childTimetable(tx, householdId, childId, true);
    await tx.delete(timetableSlots).where(eq(timetableSlots.timetableId, timetable!.id));
    const rows = pack.timetable.slots.flatMap((s) =>
      s.days.map((d) => ({ householdId, timetableId: timetable!.id, weekday: d, startsAt: s.startsAt, minutes: s.minutes, kind: s.kind, subject: s.subject ?? null, label: s.label ?? null })),
    );
    if (rows.length) await tx.insert(timetableSlots).values(rows);
  }
  const years = await loadYears(tx);
  const termStart = (name?: string) => {
    if (!name) return undefined;
    const same = years.flatMap((y) => y.terms).filter((t) => t.name.toLowerCase() === name.toLowerCase() && t.startsOn >= (pack.school_year?.startsOn ?? ""));
    return (same.find((t) => t.endsOn >= today) ?? same[0])?.startsOn;
  };
  let lessonCount = 0;
  let unitCount = 0;
  let alreadyThere = 0;
  for (const u of pack.units) {
    const startsOn = termStart(u.term) ?? u.startsOn ?? fallbackStart;
    const start = topUp ? startsOn : (u.startsOn ?? termStart(u.term) ?? fallbackStart);
    const fresh = topUp && childId ? await onlyNew(tx, childId, u, start) : { lessons: u.lessons, unitId: undefined };
    alreadyThere += u.lessons.length - fresh.lessons.length;
    if (!fresh.lessons.length) continue;
    lessonCount += fresh.lessons.length;
    if (fresh.unitId) {
      await addToUnit(tx, householdId, fresh.unitId, fresh.lessons, pack.title);
      continue;
    }
    unitCount++;
    const unitId = await createUnit(tx, householdId, { ...u, lessons: fresh.lessons }, pack.title);
    if (childId) await tx.insert(unitAssignments).values({ householdId, childId, unitId, startsOn: start });
  }
  const r = childId ? await reflow(tx, householdId, childId, today) : null;
  await audit(tx, householdId, userId, "pack.imported", pack.title, { units: unitCount, lessons: lessonCount });
  return { ok: true as const, lessons: lessonCount, units: pack.units.length ? Math.max(unitCount, topUp ? 1 : 0) : 0, placed: r?.placed, unplaced: r?.unplaced.reduce((n, u) => n + u.lessons, 0), alreadyThere, timetable: useTimetable, notes };
}

export async function importPack(opts: { householdId: string; userId: string; pack: AnyPack | CurriculumPack; childId?: string; date?: string; today?: string; topUp?: boolean; replaceTimetable?: boolean }): Promise<ImportResult> {
  const { householdId, userId, pack } = opts;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  return withHousehold(householdId, async (tx) => {
    if (pack.kind === "curriculum") {
      await saveCurriculum(tx, householdId, pack);
      await audit(tx, householdId, userId, "curriculum.imported", pack.slug, { objectives: pack.objectives.length });
      return { ok: true as const, lessons: 0, objectives: pack.objectives.length };
    }
    if (opts.childId) {
      const [child] = await tx.select({ id: children.id }).from(children).where(eq(children.id, opts.childId));
      if (!child) return { ok: false as const, errors: ["That child isn't in this household."] };
    }
    if (pack.kind === "unit") {
      const { pack_version: _v, kind: _k, ...u } = pack;
      void _v;
      void _k;
      return importYear(tx, householdId, userId, { pack_version: 1, kind: "year", title: u.title, units: [u] }, opts.childId, opts.date || today, today);
    }
    if (pack.kind === "year") return importYear(tx, householdId, userId, pack, opts.childId, opts.date || today, today, opts.topUp, opts.replaceTimetable);
    if (pack.kind === "lessons") {
      for (const l of pack.lessons) await tx.insert(lessons).values(lessonRow(householdId, l, pack.title));
      await audit(tx, householdId, userId, "pack.imported", pack.title, { lessons: pack.lessons.length });
      return { ok: true as const, lessons: pack.lessons.length };
    }

    const date = opts.date || pack.date;
    if (!date) return { ok: false as const, errors: ["Choose a date for this day."] };
    if (!opts.childId) return { ok: false as const, errors: ["Choose which child this day is for."] };
    const [child] = await tx.select({ id: children.id }).from(children).where(eq(children.id, opts.childId));
    if (!child) return { ok: false as const, errors: ["That child isn't in this household."] };

    let [day] = await tx.select().from(days).where(and(eq(days.childId, child.id), eq(days.date, date)));
    if (day) {
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(events).where(eq(events.dayId, day.id));
      if (n > 0) return { ok: false as const, errors: [`${date} already has work logged, so it can't be replaced.`] };
      await tx.delete(scheduledLessons).where(eq(scheduledLessons.dayId, day.id));
      [day] = await tx.update(days).set({ schedule: pack.schedule, notes: pack.notes.join("\n\n") || null, status: "planned" }).where(eq(days.id, day.id)).returning();
    } else {
      [day] = await tx
        .insert(days)
        .values({ householdId, childId: child.id, date, schedule: pack.schedule, notes: pack.notes.join("\n\n") || null })
        .returning();
    }

    let position = 0;
    for (const l of pack.lessons) {
      const [row] = await tx.insert(lessons).values(lessonRow(householdId, l, pack.title)).returning({ id: lessons.id });
      await tx.insert(scheduledLessons).values({
        householdId,
        childId: child.id,
        dayId: day.id,
        lessonId: row.id,
        startsAt: l.startsAt ?? null,
        position: position++,
      });
    }
    await audit(tx, householdId, userId, "pack.imported", pack.title, { dayId: day.id, date, lessons: pack.lessons.length });
    return { ok: true as const, dayId: day.id, lessons: pack.lessons.length };
  });
}
