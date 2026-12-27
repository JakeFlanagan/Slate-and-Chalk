import { lessonSchema, type Activity, type Lesson, type YearPack } from "@/activities/schema";
import type { SubjectId } from "@/activities/subjects";
import { readWorkbook, type ReadSheet } from "@/office/xlsx";
import { isISODate } from "@/plan/dates";
import { activityFromCells, subjectFrom } from "./cells";

export type Row = { n: number; cells: string[] };
export type ReadPlan = { ok: true; pack: YearPack; fromWorkbook: boolean } | { ok: false; errors: string[] };
type Context = { title: string; where?: string; topics?: Map<string, string>; termStarts?: Map<string, string> };

const norm = (h: string) =>
  h
    .trim()
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const COLUMNS = {
  unit: ["unit", "topic", "scheme"],
  subject: ["subject"],
  title: ["title", "lesson", "lesson_title"],
  term: ["half_term", "term", "when"],
  status: ["status"],
  aim: ["aim", "objective", "learning_objective"],
  codes: ["curriculum_codes", "codes", "objectives", "curriculum_goals"],
  needs: ["needs", "youll_need", "things_needed", "resources", "materials"],
  warmUp: ["warm_up", "warmup", "starter"],
  teaching: ["teaching_notes", "teacher_notes", "how_to_teach_it"],
  instructions: ["instructions", "task", "activity", "what_to_do", "notes"],
  minutes: ["minutes", "duration", "mins"],
  startsOn: ["starts_on", "start", "start_date"],
  also: ["also", "also_covers", "also_subjects", "cross_curricular"],
} as const;
type Column = keyof typeof COLUMNS;

const MAX_ACTIVITIES = 12;

function findHeader(rows: Row[]): number {
  return rows.slice(0, 12).findIndex((r) => {
    const h = r.cells.map(norm);
    return h.includes("subject") && h.some((x) => (COLUMNS.title as readonly string[]).includes(x));
  });
}

export function readLessonRows(rows: Row[], ctx: Context): { ok: true; pack: YearPack } | { ok: false; errors: string[] } {
  if (rows.length < 2) return { ok: false, errors: ["The spreadsheet needs a header row and at least one lesson."] };
  const at = Math.max(0, findHeader(rows));
  const header = rows[at].cells.map(norm);
  const col = Object.fromEntries((Object.keys(COLUMNS) as Column[]).map((k) => [k, header.findIndex((h) => (COLUMNS[k] as readonly string[]).includes(h))])) as Record<Column, number>;
  const missing = [
    ...(col.subject < 0 ? ['Add a "subject" column (phonics, maths, writing, history and so on).'] : []),
    ...(col.title < 0 ? ['Add a "title" column for each lesson\'s name.'] : []),
  ];
  if (missing.length) return { ok: false, errors: missing };
  const activityCols = Array.from({ length: MAX_ACTIVITIES }, (_, i) => ({
    type: header.findIndex((h) => h === `activity_${i + 1}` || h === `activity_${i + 1}_type`),
    title: header.indexOf(`activity_${i + 1}_title`),
    prompt: header.indexOf(`activity_${i + 1}_instructions`),
    content: header.indexOf(`activity_${i + 1}_content`),
  })).filter((c) => c.type >= 0 || c.content >= 0);

  const errors: string[] = [];
  const units = new Map<string, YearPack["units"][number]>();
  for (const { n, cells } of rows.slice(at + 1)) {
    const cell = (i: number) => (i >= 0 ? (cells[i] ?? "").trim() : "");
    const get = (k: Column) => cell(col[k]);
    const where = `${ctx.where ?? "Row"} ${n}`;
    if (/^(already|taught|done|skipped)/i.test(get("status"))) continue;
    const written = activityCols.map((c) => ({ type: cell(c.type), title: cell(c.title), prompt: cell(c.prompt), content: cell(c.content) }));
    const used = written.map((a, i) => ({ ...a, i })).filter((a) => a.type || a.title || a.prompt || a.content);
    if (!get("title")) {
      const started = used.length > 0 || (["unit", "aim", "codes", "needs", "warmUp", "teaching", "instructions"] as Column[]).some((k) => get(k));
      if (started) errors.push(`${where}: no title.`);
      continue;
    }
    const subject = subjectFrom(get("subject"));
    if (!subject) {
      errors.push(get("subject") ? `${where}: "${get("subject")}" isn't a subject the app knows. Use one from the list, or Other.` : `${where}: no subject.`);
      continue;
    }
    const activities: Activity[] = [];
    for (const a of used) {
      const r = activityFromCells(`a${a.i + 1}`, a);
      if (r.activity) activities.push(r.activity);
      else errors.push(`${where}, activity ${a.i + 1}: ${r.problem}`);
    }
    if (!activities.length) activities.push({ id: "task", type: "info", title: "What to do", text: get("instructions") || get("aim") || get("title") });
    const also = get("also").split(/[;,/\n]+/).map((w) => w.trim()).filter(Boolean).map(subjectFrom).filter((s): s is SubjectId => s !== null);
    const minutes = Number(get("minutes"));
    const lesson = lessonSchema.safeParse({
      subject,
      title: get("title").replace(/\s+/g, " ").slice(0, 120),
      aim: get("aim") || undefined,
      needs: get("needs") || undefined,
      warmUp: get("warmUp") || undefined,
      teacherNotes: get("teaching").split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 20),
      objectives: get("codes").split(/[;,\s]+/).filter(Boolean),
      also,
      minutes: Number.isFinite(minutes) && minutes > 0 ? Math.round(minutes) : undefined,
      activities,
    });
    if (!lesson.success) {
      const issue = lesson.error.issues[0];
      errors.push(`${where}: ${String(issue.path[0] ?? "lesson")}: ${issue.message}`);
      continue;
    }
    const term = get("term");
    const name = get("unit") || ctx.topics?.get(`${subject}|${term.toLowerCase()}`) || (term ? `${subjectTitle(subject)}, ${term}` : subjectTitle(subject));
    const key = `${name.toLowerCase()}|${subject}|${term.toLowerCase()}`;
    const startsOn = get("startsOn") || ctx.termStarts?.get(term.toLowerCase());
    if (startsOn && !isISODate(startsOn)) {
      errors.push(`${where}: "${startsOn}" isn't a date the app can read. Write it like 2027-01-04.`);
      continue;
    }
    if (!units.has(key)) units.set(key, { subject, title: name.slice(0, 120), objectives: [], lessons: [], ...(startsOn ? { startsOn } : {}), ...(term ? { term } : {}) });
    units.get(key)!.lessons.push(lesson.data as Lesson);
  }
  if (errors.length) return { ok: false, errors: errors.length > 15 ? [...errors.slice(0, 15), `and ${errors.length - 15} more.`] : errors };
  if (!units.size) return { ok: false, errors: ["There are no new lessons in it yet. Give at least one lesson a title."] };
  return { ok: true, pack: { pack_version: 1, kind: "year", title: ctx.title.slice(0, 120) || "Spreadsheet", units: [...units.values()] } };
}

const subjectTitle = (s: string) => (s === "pe" || s === "re" || s === "pshe" || s === "dt" ? s.toUpperCase() : s.charAt(0).toUpperCase() + s.slice(1));

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export function readTime(s: string): string | null {
  if (/^0\.\d+$/.test(s.trim())) {
    const min = Math.round(Number(s) * 1440);
    return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  }
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm)?$/i.exec(s.trim());
  if (!m || (!m[2] && !m[3])) return null;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  const min = Number(m[2] ?? 0);
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}

function readTimetable(sheet: ReadSheet | undefined, errors: string[]): YearPack["timetable"] {
  if (!sheet) return undefined;
  const at = sheet.rows.findIndex((r) => r.cells.map(norm).includes("day") && r.cells.map(norm).includes("starts"));
  if (at < 0) return undefined;
  const h = sheet.rows[at].cells.map(norm);
  const slots: NonNullable<YearPack["timetable"]>["slots"] = [];
  for (const { n, cells } of sheet.rows.slice(at + 1)) {
    const get = (k: string) => (cells[h.indexOf(k)] ?? "").trim();
    if (!get("day") && !get("starts")) continue;
    const day = DAYS.findIndex((d) => get("day").length >= 3 && d.startsWith(get("day").toLowerCase().slice(0, 3))) + 1;
    const startsAt = readTime(get("starts"));
    const minutes = Math.round(Number(get("minutes")));
    const what = get("what");
    const subject = subjectFrom(what);
    if (!day || !startsAt || !(minutes >= 5 && minutes <= 480) || !what) {
      errors.push(`Timetable sheet, row ${n}: needs a day, a start time like 09:30, minutes (5 or more) and what's happening.`);
      continue;
    }
    slots.push(subject ? { days: [day], startsAt, minutes, kind: "lesson", subject } : { days: [day], startsAt, minutes, kind: /break|snack|lunch|play/i.test(what) ? "break" : "routine", label: what.slice(0, 80) });
  }
  return slots.length ? { slots } : undefined;
}

export function readPlanWorkbook(bytes: Uint8Array, title: string): ReadPlan {
  let sheets: ReadSheet[];
  try {
    sheets = readWorkbook(bytes);
  } catch (e) {
    return { ok: false, errors: [(e as Error).message === "too big" ? "That workbook is too big to load." : "That file couldn't be opened. Save it as an Excel workbook (.xlsx) and try again."] };
  }
  const named = (name: string) => sheets.find((s) => s.name.trim().toLowerCase() === name.toLowerCase());
  const lessons = named("Lessons") ?? sheets.find((s) => findHeader(s.rows) >= 0);
  if (!lessons) return { ok: false, errors: ["There's no sheet of lessons in that workbook. It needs one with Subject and Lesson title columns."] };

  const lists = named("Lists");
  const terms = (lists?.rows ?? []).map((r) => ({ name: (r.cells[4] ?? "").trim(), kind: r.cells[5], startsOn: r.cells[6] ?? "", endsOn: r.cells[7] ?? "" })).filter((t) => t.name && isISODate(t.startsOn) && isISODate(t.endsOn));
  const [y] = (lists?.rows ?? []).filter((r) => r.cells[3] === "Year");
  const termStarts = new Map(terms.filter((t) => t.kind !== "holiday").map((t) => [t.name.toLowerCase(), t.startsOn]));

  const topics = new Map<string, string>();
  const plan = named("Year plan");
  const head = plan?.rows.find((r) => norm(r.cells[0] ?? "") === "subject")?.cells ?? [];
  for (const r of plan?.rows ?? []) {
    const s = subjectFrom(r.cells[0] ?? "");
    if (!s || /lessons/i.test(r.cells[1] ?? "")) continue;
    head.forEach((term, i) => {
      const topic = (r.cells[i] ?? "").split("\n")[0].trim();
      if (i > 1 && topic) topics.set(`${s}|${term.split("\n")[0].trim().toLowerCase()}`, topic);
    });
  }

  const r = readLessonRows(lessons.rows, { title, where: `${lessons.name} sheet, row`, topics, termStarts });
  const errors: string[] = [];
  const timetable = lists ? readTimetable(named("Timetable"), errors) : undefined;
  if (!r.ok || errors.length) return { ok: false, errors: [...(r.ok ? [] : r.errors), ...errors.slice(0, 10)] };
  if (timetable) r.pack.timetable = timetable;
  if (y && isISODate(y.cells[6]) && isISODate(y.cells[7]))
    r.pack.school_year = { label: y.cells[4], startsOn: y.cells[6], endsOn: y.cells[7], terms: terms.filter((t) => t.name !== y.cells[4]).map((t) => ({ ...t, kind: t.kind === "holiday" ? ("holiday" as const) : ("half_term" as const) })) };
  return { ok: true, pack: r.pack, fromWorkbook: true };
}
