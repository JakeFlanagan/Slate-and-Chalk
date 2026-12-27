import fs from "node:fs";
import path from "node:path";
import type { KeyStage } from "@/activities/requirements";
import type { YearPack } from "@/activities/schema";
import type { SubjectId } from "@/activities/subjects";
import { addDays, mondayOf, type ISODate } from "@/plan/dates";
import { openOn } from "@/plan/terms";
import { parsePlanFile, type PlanUnit } from "./parse";

export const WEEKS = 36;
export type Level = "essentials" | "recommended" | "advanced";

export const LEVELS: { id: Level; name: string; short: string; blurb: string }[] = [
  { id: "essentials", name: "Essentials", short: "The bare minimum", blurb: "Reading, writing and maths, four mornings a week. A calm place to start, or enough for a hard year." },
  { id: "recommended", name: "Recommended", short: "A good balance", blurb: "Essentials, plus a little of every subject schools teach. Right for most families." },
  { id: "advanced", name: "Advanced", short: "Everything and then some", blurb: "Recommended, plus harder reading, writing and maths, a language and big projects. For a child who's flying." },
];

export const STAGES = [
  { id: "reception", year: 0, name: "Reception", keyStage: "eyfs", stage: "Early years", ages: "Age 4 to 5" },
  { id: "year-1", year: 1, name: "Year 1", keyStage: "ks1", stage: "Key Stage 1", ages: "Age 5 to 6" },
  { id: "year-2", year: 2, name: "Year 2", keyStage: "ks1", stage: "Key Stage 1", ages: "Age 6 to 7" },
  { id: "year-3", year: 3, name: "Year 3", keyStage: "ks2", stage: "Key Stage 2", ages: "Age 7 to 8" },
  { id: "year-4", year: 4, name: "Year 4", keyStage: "ks2", stage: "Key Stage 2", ages: "Age 8 to 9" },
  { id: "year-5", year: 5, name: "Year 5", keyStage: "ks2", stage: "Key Stage 2", ages: "Age 9 to 10" },
  { id: "year-6", year: 6, name: "Year 6", keyStage: "ks2", stage: "Key Stage 2", ages: "Age 10 to 11" },
] as const satisfies { id: string; year: number; name: string; keyStage: KeyStage; stage: string; ages: string }[];
export type StageId = (typeof STAGES)[number]["id"];

const CORE: SubjectId[] = ["phonics", "reading", "writing", "maths"];
const EXTRA: SubjectId[] = ["languages", "other"];

export const inLevel = (level: Level, s: SubjectId) => CORE.includes(s) || (level !== "essentials" && (!EXTRA.includes(s) || level === "advanced"));

const cache = new Map<StageId, PlanUnit[]>();

export function planUnits(stage: StageId): PlanUnit[] {
  const kept = cache.get(stage);
  if (kept) return kept;
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), "plan-packs", stage);
  const files = fs.existsSync(/*turbopackIgnore: true*/ dir) ? fs.readdirSync(/*turbopackIgnore: true*/ dir).filter((f) => f.endsWith(".md")).sort() : [];
  const units = files.flatMap((f) => parsePlanFile(fs.readFileSync(/*turbopackIgnore: true*/ path.join(dir, f), "utf8"), `${stage}/${f}`));
  units.sort((a, b) => a.week - b.week);
  if (process.env.NODE_ENV === "production") cache.set(stage, units);
  return units;
}

export function levelUnits(stage: StageId, level: Level): PlanUnit[] {
  const mine = planUnits(stage).filter((u) => inLevel(level, u.subject) && (level === "advanced" || !u.advanced));
  if (level !== "advanced") return mine;
  return mine.map((u) => ({ ...u, lessons: u.lessons.map((l) => (l.stretch ? { ...l, teacherNotes: [...l.teacherNotes, `Go further: ${l.stretch}`] } : l)) }));
}

type Slot = NonNullable<YearPack["timetable"]>["slots"][number];
const lesson = (days: number[], startsAt: string, minutes: number, subject: SubjectId): Slot => ({ days, startsAt, minutes, kind: "lesson", subject });
const pause = (days: number[], startsAt: string, minutes: number, label: string): Slot => ({ days, startsAt, minutes, kind: "break", label });

export function planWeek(stage: StageId, level: Level): Slot[] {
  const all = [1, 2, 3, 4];
  const { year } = STAGES.find((x) => x.id === stage)!;
  const long = year >= 5 ? 45 : year >= 3 ? 40 : year >= 1 ? 30 : 20;
  const at = (n: number) => `${String(9 + Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  const gap = long + 5;
  const first: SubjectId = year >= 3 ? "reading" : "phonics";
  const week = [
    lesson(all, at(0), long, first),
    pause(all, at(long), 10, "Movement break"),
    lesson(all, at(long + 10), long, "maths"),
    pause(all, at(2 * long + 10), 25, "Snack and outside play"),
    lesson([1, 3], at(2 * long + 35), long, "writing"),
    lesson([2, 4], at(2 * long + 35), long, year >= 3 ? "writing" : "reading"),
  ];
  if (level === "essentials") return week;
  const pm = 240;
  week.push(
    lesson([1], at(pm), long, "science"),
    lesson([1], at(pm + gap), long, "music"),
    lesson([2], at(pm), long, "history"),
    lesson([2], at(pm + gap), long, "pe"),
    lesson([3], at(pm), long, "geography"),
    lesson([3], at(pm + gap), long, "computing"),
    lesson([4], at(pm), long, "art"),
    lesson([4], at(pm + gap), long, "pshe"),
    lesson([5], at(0), long, "re"),
    lesson([5], at(gap), long, "dt"),
  );
  if (level === "advanced")
    week.push(
      pause([5], at(2 * gap - 5), 20, "Snack and outside play"),
      lesson([5], at(2 * gap + 15), long, "languages"),
      lesson([5], at(pm), long, "maths"),
      lesson([5], at(pm + gap), long, "writing"),
      lesson([5], at(pm + 2 * gap), long, "other"),
    );
  return week;
}

type Year = Parameters<typeof openOn>[1][number];

export function weekStarts(start: ISODate, years: Year[]): ISODate[] {
  const out: ISODate[] = [];
  for (let monday = mondayOf(start), tries = 0; out.length < WEEKS && tries < 80; monday = addDays(monday, 7), tries++) {
    if ([0, 1, 2, 3, 4].some((i) => addDays(monday, i) >= start && openOn(addDays(monday, i), years))) out.push(monday < start ? start : monday);
  }
  while (out.length < WEEKS) out.push(addDays(out[out.length - 1] ?? start, 7));
  return out;
}

export function readyPlan(stage: StageId, level: Level, start: ISODate, years: Year[], withTimetable: boolean): YearPack {
  const starts = weekStarts(start, years);
  const s = STAGES.find((x) => x.id === stage)!;
  return {
    pack_version: 1,
    kind: "year",
    title: `${s.name}: ${LEVELS.find((l) => l.id === level)!.name}`,
    ...(withTimetable ? { timetable: { slots: planWeek(stage, level) } } : {}),
    units: levelUnits(stage, level).map((u) => ({
      subject: u.subject,
      title: u.title,
      description: u.description || undefined,
      objectives: [...new Set(u.lessons.flatMap((l) => l.objectives))].slice(0, 60),
      startsOn: starts[u.week - 1],
      lessons: u.lessons.map(({ stretch, ...l }) => (void stretch, l)),
    })),
  };
}
