import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { children, days, lessons, scheduledLessons, unitAssignments, units } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { subjectRule, type KeyStage, type Region, type Tier } from "@/activities/requirements";
import type { Activity } from "@/activities/schema";
import { SUBJECT_IDS, type SubjectId } from "@/activities/subjects";
import { curriculumForChild, curriculumObjectives } from "@/curriculum/store";
import { addDays, eachDay, mondayOf, weekday, type ISODate } from "@/plan/dates";
import { childTimetable, loadYears } from "@/plan/planner";
import { suggestedWeek } from "@/plan/presets";
import { openOn, termOn, typicalEnglishYear, type YearDraft } from "@/plan/terms";
import { schoolYearStarting, stageInNation, stageIsForYear, stageOfYear } from "./year";

export type PackSlot = { weekday: number; at: string; minutes: number; kind: string; subject: SubjectId | null; label: string | null };
export type Written = { title: string; unit: string; aim: string; needs: string; warmUp: string; notes: string[]; codes: string[]; activities: Activity[]; done: boolean };
export type LessonSpace = { date: ISODate; subject: SubjectId; term: string; minutes: number | null; written?: Written };
export type PackWeek = { n: number; monday: ISODate; term: string; holiday: string; open: ISODate[]; off: ISODate[] };
export type Goal = { code: string; subject: string; stage: string; strand: string; text: string; thisYear: boolean; status: "Taught" | "Planned" | "" };
export type PackYear = YearDraft & { typical: boolean };
export type PackData = {
  name: string | null;
  region: Region;
  yearNumber: number;
  keyStage: KeyStage;
  year: PackYear;
  period: { name: string; from: ISODate; to: ISODate };
  weeks: PackWeek[];
  slots: PackSlot[];
  slotsSuggested: boolean;
  spaces: LessonSpace[];
  yearCounts: Map<string, number>;
  goals: Goal[];
  curriculum: { name: string; source: string; licence: string } | null;
  subjects: { id: SubjectId; tier: Tier; inSchool: string; perWeek: number; minutes: number }[];
};

export type PackChoice = { child: typeof children.$inferSelect; region: Region; today: ISODate; yearNumber: number; yearStart: number; termName: string | null; withName: boolean };

export async function packYear(tx: Tx, start: number): Promise<PackYear> {
  const label = `${start}-${String(start + 1).slice(2)}`;
  const saved = (await loadYears(tx)).find((y) => y.label === label || schoolYearStarting(y.startsOn) === start);
  if (!saved) return { ...typicalEnglishYear(start), typical: true };
  return {
    label: saved.label,
    startsOn: saved.startsOn,
    endsOn: saved.endsOn,
    terms: saved.terms.map((t) => ({ name: t.name, kind: t.kind === "holiday" ? "holiday" : "half_term", startsOn: t.startsOn, endsOn: t.endsOn })),
    typical: false,
  };
}

export async function gatherPack(tx: Tx, householdId: string, c: PackChoice): Promise<PackData> {
  const { child, region, today } = c;
  const year = await packYear(tx, c.yearStart);
  const teaching = year.terms.filter((t) => t.kind !== "holiday");
  const term = teaching.find((t) => t.name === c.termName);
  const from = [term?.startsOn ?? year.startsOn, today].sort()[1];
  const period = { name: term?.name ?? (from > year.startsOn ? "the rest of the year" : "the whole year"), from, to: term?.endsOn ?? year.endsOn };

  const own = (await childTimetable(tx, householdId, child.id)).slots;
  const keyStage = stageOfYear(c.yearNumber);
  const slotsSuggested = !own.some((s) => s.kind === "lesson");
  const slots: PackSlot[] = (
    slotsSuggested
      ? suggestedWeek(keyStage).flatMap((s) => s.days.map((d) => ({ weekday: d, at: s.at, minutes: s.min, kind: s.kind, subject: s.subject ?? null, label: s.label ?? null })))
      : own.map((s) => ({ weekday: s.weekday, at: s.startsAt.slice(0, 5), minutes: s.minutes, kind: s.kind, subject: s.subject as SubjectId | null, label: s.label }))
  ).sort((a, b) => a.weekday - b.weekday || a.at.localeCompare(b.at));
  const lessonSlots = slots.filter((s) => s.kind === "lesson" && s.subject);

  const dayRows = await tx.select({ date: days.date, status: days.status }).from(days).where(and(eq(days.childId, child.id), gte(days.date, year.startsOn), lte(days.date, year.endsOn)));
  const off = new Set(dayRows.filter((d) => d.status === "skipped").map((d) => d.date));
  const isOpen = (d: ISODate) => openOn(d, [year]) && !off.has(d) && lessonSlots.some((s) => s.weekday === weekday(d));

  const weeks: PackWeek[] = [];
  let n = 0;
  for (let monday = mondayOf(year.startsOn); monday <= year.endsOn; monday = addDays(monday, 7)) {
    const all = [...eachDay(monday, addDays(monday, 6))];
    const open = all.filter(isOpen);
    const holiday = year.terms.find((t) => t.kind === "holiday" && t.startsOn <= addDays(monday, 6) && t.endsOn >= monday)?.name ?? "";
    const inTerm = open.length ? termOn(open[0], [year]) : null;
    weeks.push({ n: open.length ? ++n : 0, monday, term: inTerm && inTerm.kind !== "holiday" ? inTerm.name : "", holiday: open.length ? "" : holiday, open, off: all.filter((d) => off.has(d)) });
  }

  const planned = await tx
    .select({
      date: days.date,
      status: scheduledLessons.status,
      subject: lessons.subject,
      title: lessons.title,
      aim: lessons.aim,
      needs: lessons.needs,
      warmUp: lessons.warmUp,
      notes: lessons.teacherNotes,
      codes: lessons.objectiveCodes,
      activities: lessons.activities,
      unit: units.title,
    })
    .from(scheduledLessons)
    .innerJoin(days, eq(days.id, scheduledLessons.dayId))
    .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
    .leftJoin(unitAssignments, eq(unitAssignments.id, scheduledLessons.unitAssignmentId))
    .leftJoin(units, eq(units.id, unitAssignments.unitId))
    .where(and(eq(scheduledLessons.childId, child.id), inArray(scheduledLessons.status, ["planned", "done"])))
    .orderBy(asc(days.date), asc(scheduledLessons.position));

  const waiting = new Map<string, Written[]>();
  for (const l of planned) {
    const key = `${l.date}|${l.subject}`;
    const w: Written = {
      title: l.title,
      unit: l.unit ?? "",
      aim: l.aim ?? "",
      needs: l.needs ?? "",
      warmUp: l.warmUp ?? "",
      notes: l.notes as string[],
      codes: l.codes as string[],
      activities: l.activities as Activity[],
      done: l.status === "done",
    };
    waiting.set(key, [...(waiting.get(key) ?? []), w]);
  }

  const spaces: LessonSpace[] = [];
  const yearCounts = new Map<string, number>();
  const order = (s: string) => SUBJECT_IDS.indexOf(s as SubjectId);
  for (const date of eachDay(year.startsOn, year.endsOn)) {
    if (!isOpen(date)) continue;
    const termName = termOn(date, [year])?.name ?? year.label;
    const inPeriod = date >= period.from && date <= period.to;
    for (const s of lessonSlots.filter((x) => x.weekday === weekday(date))) {
      const key = `${s.subject}|${termName}`;
      yearCounts.set(key, (yearCounts.get(key) ?? 0) + 1);
      if (inPeriod) spaces.push({ date, subject: s.subject!, term: termName, minutes: s.minutes, written: waiting.get(`${date}|${s.subject}`)?.shift() });
    }
  }
  const termOrder = new Map(teaching.map((t, i) => [t.name, i]));
  spaces.sort((a, b) => (termOrder.get(a.term) ?? 0) - (termOrder.get(b.term) ?? 0) || order(a.subject) - order(b.subject) || a.date.localeCompare(b.date));

  const cur = await curriculumForChild(tx, { curriculumId: child.curriculumId, schoolYear: `Year ${c.yearNumber}`, dateOfBirth: null }, region);
  const objs = cur ? await curriculumObjectives(tx, cur.id) : [];
  const nationStage = cur?.householdId === null ? stageInNation(cur.region, c.yearNumber) : null;
  const taught = new Set(planned.filter((l) => l.status === "done").flatMap((l) => l.codes as string[]));
  const coming = new Set(planned.filter((l) => l.status === "planned").flatMap((l) => l.codes as string[]));
  const goals: Goal[] = objs.map((o) => ({
    code: o.code,
    subject: o.subject,
    stage: o.stage,
    strand: o.strand ?? "",
    text: o.text,
    thisYear: nationStage ? o.stage === nationStage : stageIsForYear(o.stage, c.yearNumber),
    status: taught.has(o.code) ? "Taught" : coming.has(o.code) ? "Planned" : "",
  }));

  const subjects = SUBJECT_IDS.filter((s) => s !== "other" || lessonSlots.some((x) => x.subject === "other")).map((id) => {
    const mine = lessonSlots.filter((s) => s.subject === id);
    return { id, ...subjectRule(region, keyStage, id), perWeek: mine.length, minutes: mine.reduce((t, s) => t + s.minutes, 0) };
  });

  return {
    name: c.withName ? child.name : null,
    region,
    yearNumber: c.yearNumber,
    keyStage,
    year,
    period,
    weeks,
    slots,
    slotsSuggested,
    spaces,
    yearCounts,
    goals,
    curriculum: cur ? { name: cur.name, source: cur.source ?? "", licence: cur.licence ?? "" } : null,
    subjects,
  };
}
