import { z } from "zod";
import { isISODate } from "@/plan/dates";
import { SUBJECT_IDS } from "./subjects";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "use lower-case letters, digits and dashes");
const text = (max = 300) => z.string().trim().min(1).max(max);

const base = {
  id,
  title: text(120),
  prompt: z.string().trim().max(300).optional(),
  teacher: z.string().trim().max(1000).optional(),
  skill: z.string().trim().max(60).optional(),
  objectives: z.array(z.string().max(40)).max(20).optional(),
};

const word = z.union([text(40), z.array(text(8)).min(1).max(12)]);

export const activitySchemas = {
  flash: z.object({ ...base, type: z.literal("flash"), items: z.array(text(12)).min(1).max(60) }),
  words: z.object({
    ...base,
    type: z.literal("words"),
    items: z.array(word).min(1).max(40),
    fred: z.boolean().default(true),
  }),
  sentences: z.object({ ...base, type: z.literal("sentences"), items: z.array(text(200)).min(1).max(20) }),
  timer: z.object({ ...base, type: z.literal("timer"), text: text(1000) }),
  spell: z.object({ ...base, type: z.literal("spell"), items: z.array(z.array(text(8)).min(1).max(12)).min(1).max(20) }),
  paper: z.object({
    ...base,
    type: z.literal("paper"),
    say: z.string().trim().max(300).optional(),
    starters: z.array(text(80)).max(6).optional(),
    checklist: z.array(text(80)).max(8).default(["Capital letter at the start", "Finger spaces", "Full stop at the end", "I read it back and it makes sense"]),
  }),
  pad: z.object({
    ...base,
    type: z.literal("pad"),
    items: z
      .array(
        z.object({
          prompt: z.string().trim().max(120).optional(),
          show: z.string().trim().max(8).optional(),
          count: z.number().int().min(1).max(30).optional(),
          answer: z.number().int().min(0).max(1000),
        }),
      )
      .min(1)
      .max(30),
    max: z.number().int().min(1).max(100).default(10),
  }),
  numberline: z.object({
    ...base,
    type: z.literal("numberline"),
    lines: z
      .array(z.object({ from: z.number().int(), to: z.number().int(), blanks: z.array(z.number().int()).min(1).max(20) }))
      .min(1)
      .max(10),
    max: z.number().int().min(1).max(100).default(10),
  }),
  choose: z.object({
    ...base,
    type: z.literal("choose"),
    items: z
      .array(
        z.object({
          prompt: z.string().trim().max(120).optional(),
          options: z.array(z.union([z.string().max(40), z.number()])).min(2).max(6),
          answer: z.union([z.string().max(40), z.number()]),
        }),
      )
      .min(1)
      .max(20),
  }),
  sort: z.object({
    ...base,
    type: z.literal("sort"),
    bins: z.array(z.object({ key: id, label: text(40) })).min(2).max(4),
    items: z.array(z.object({ text: text(60), bin: id })).min(2).max(24),
  }),
  talk: z.object({ ...base, type: z.literal("talk"), fields: z.array(text(80)).min(1).max(8) }),
  pick: z.object({
    ...base,
    type: z.literal("pick"),
    options: z.array(z.object({ label: text(40), icon: z.string().max(8).optional() })).min(2).max(12),
    count: z.number().int().min(1).max(6).default(2),
    detail: z.string().trim().max(120).default("In my version it is ..."),
  }),
  draw: z.object({ ...base, type: z.literal("draw"), canvases: z.array(text(60)).min(1).max(4) }),
  challenge: z.object({ ...base, type: z.literal("challenge"), text: text(300) }),
  info: z.object({ ...base, type: z.literal("info"), text: z.string().trim().max(1000).optional(), bullets: z.array(text(200)).max(12).optional() }),
};

export const activitySchema = z.discriminatedUnion("type", [
  activitySchemas.flash,
  activitySchemas.words,
  activitySchemas.sentences,
  activitySchemas.timer,
  activitySchemas.spell,
  activitySchemas.paper,
  activitySchemas.pad,
  activitySchemas.numberline,
  activitySchemas.choose,
  activitySchemas.sort,
  activitySchemas.talk,
  activitySchemas.pick,
  activitySchemas.draw,
  activitySchemas.challenge,
  activitySchemas.info,
]);

export type Activity = z.infer<typeof activitySchema>;
export type ActivityType = Activity["type"];
export type ActivityOf<T extends ActivityType> = Extract<Activity, { type: T }>;

export const SUBJECTS = SUBJECT_IDS;
export type Subject = (typeof SUBJECTS)[number];

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use 24-hour time like 09:30");

export const lessonSchema = z
  .object({
    subject: z.enum(SUBJECTS),
    title: text(120),
    aim: z.string().trim().max(500).optional(),
    needs: z.string().trim().max(500).optional(),
    warmUp: z.string().trim().max(500).optional(),
    teacherNotes: z.array(text(1000)).max(20).default([]),
    minutes: z.number().int().min(1).max(240).optional(),
    startsAt: hhmm.optional(),
    also: z.array(z.enum(SUBJECTS)).max(6).default([]),
    objectives: z.array(z.string().max(40)).max(40).default([]),
    activities: z.array(activitySchema).min(1).max(30),
  })
  .superRefine((l, ctx) => {
    const seen = new Set<string>();
    l.activities.forEach((a, i) => {
      if (seen.has(a.id)) ctx.addIssue({ code: "custom", path: ["activities", i, "id"], message: `activity id "${a.id}" is used twice` });
      seen.add(a.id);
      if (a.type === "sort") {
        const keys = new Set(a.bins.map((b) => b.key));
        a.items.forEach((it, j) => {
          if (!keys.has(it.bin)) ctx.addIssue({ code: "custom", path: ["activities", i, "items", j, "bin"], message: `no bin called "${it.bin}"` });
        });
      }
      if (a.type === "choose") {
        a.items.forEach((it, j) => {
          if (!it.options.some((o) => String(o) === String(it.answer)))
            ctx.addIssue({ code: "custom", path: ["activities", i, "items", j, "answer"], message: "the answer must be one of the options" });
        });
      }
      if (a.type === "numberline") {
        a.lines.forEach((ln, j) => {
          const lo = Math.min(ln.from, ln.to);
          const hi = Math.max(ln.from, ln.to);
          if (hi - lo > 200) ctx.addIssue({ code: "custom", path: ["activities", i, "lines", j], message: "a number line can cover 200 numbers at most" });
          if (ln.blanks.some((b) => b < lo || b > hi))
            ctx.addIssue({ code: "custom", path: ["activities", i, "lines", j, "blanks"], message: "blanks must be on the line" });
        });
      }
    });
  });

export type Lesson = z.infer<typeof lessonSchema>;

export const packSchema = z.discriminatedUnion("kind", [
  z.object({
    pack_version: z.literal(1),
    kind: z.literal("day"),
    title: text(120),
    date: z.string().refine(isISODate).optional(),
    schedule: z.array(z.object({ at: hhmm, label: text(120), minutes: z.number().int().min(1).max(480).optional() })).max(40).default([]),
    notes: z.array(text(1000)).max(20).default([]),
    lessons: z.array(lessonSchema).min(1).max(12),
  }),
  z.object({
    pack_version: z.literal(1),
    kind: z.literal("lessons"),
    title: text(120),
    lessons: z.array(lessonSchema).min(1).max(200),
  }),
]);

const isoDate = z.string().refine(isISODate, "use a real date, like 2027-01-04");

export const unitSchema = z.object({
  subject: z.enum(SUBJECTS),
  title: text(120),
  description: z.string().trim().max(1000).optional(),
  objectives: z.array(z.string().max(40)).max(60).default([]),
  startsOn: isoDate.optional(),
  term: z.string().trim().max(60).optional(),
  lessons: z.array(lessonSchema).min(1).max(200),
});

export const timetableSlotSchema = z.object({
  days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  startsAt: hhmm,
  minutes: z.number().int().min(5).max(480),
  kind: z.enum(["lesson", "break", "routine"]).default("lesson"),
  subject: z.enum(SUBJECTS).optional(),
  label: z.string().trim().max(80).optional(),
});

export const MAX_YEAR_DAYS = 400;

export const schoolYearSchema = z
  .object({
    label: text(40),
    startsOn: isoDate,
    endsOn: isoDate,
    terms: z.array(z.object({ name: text(60), kind: z.enum(["half_term", "holiday"]), startsOn: isoDate, endsOn: isoDate })).max(30),
  })
  .refine((y) => (Date.parse(y.endsOn) - Date.parse(y.startsOn)) / 86_400_000 <= MAX_YEAR_DAYS, { message: "A school year can't be longer than 400 days.", path: ["endsOn"] });

export const planPackSchemas = {
  unit: z.object({ pack_version: z.literal(1), kind: z.literal("unit") }).extend(unitSchema.shape),
  year: z.object({
    pack_version: z.literal(1),
    kind: z.literal("year"),
    title: text(120),
    school_year: schoolYearSchema.optional(),
    timetable: z.object({ slots: z.array(timetableSlotSchema).max(80) }).optional(),
    units: z.array(unitSchema).max(300).default([]),
  }),
};

export const anyPackSchema = z.union([packSchema, planPackSchemas.unit, planPackSchemas.year]);
export type AnyPack = z.infer<typeof anyPackSchema>;
export type UnitInput = z.infer<typeof unitSchema>;
export type YearPack = z.infer<typeof planPackSchemas.year>;

export function fillLessonSubjects(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  type Loose = { kind?: unknown; subject?: unknown; lessons?: unknown; units?: unknown } | null;
  const list = (v: unknown) => (Array.isArray(v) ? (v as Loose[]) : []);
  const fill = (u: Loose) => list(u?.lessons).forEach((l) => l && typeof l === "object" && (l.subject ??= u?.subject));
  const r = raw as Loose;
  if (r?.kind === "unit") fill(r);
  if (r?.kind === "year") list(r.units).forEach(fill);
  return raw;
}

export function describePackErrors(error: z.ZodError, pack?: unknown): string[] {
  // A union reports every branch; show the branch for the pack's own kind.
  const issues = error.issues.flatMap((i) =>
    i.code === "invalid_union" && "errors" in i
      ? ((i.errors as z.core.$ZodIssue[][]).find((branch) => !branch.some((b) => b.path[0] === "kind")) ?? i.errors[0] ?? [i])
      : [i],
  );
  return issues.slice(0, 12).map((issue) => {
    const where = issue.path
      .map((p, i) => {
        if (typeof p === "number" && issue.path[i - 1] === "units") {
          const title = (pack as { units?: { title?: string }[] } | undefined)?.units?.[p]?.title;
          return title ? `unit ${p + 1} ("${title}")` : `unit ${p + 1}`;
        }
        if (typeof p === "number" && issue.path[i - 1] === "lessons") {
          const title = (pack as { lessons?: { title?: string }[] } | undefined)?.lessons?.[p]?.title;
          return title ? `lesson ${p + 1} ("${title}")` : `lesson ${p + 1}`;
        }
        if (typeof p === "number") return `#${p + 1}`;
        return String(p);
      })
      .filter((p) => p !== "lessons" && p !== "units")
      .join(", ");
    return where ? `${where}: ${issue.message}` : issue.message;
  });
}
