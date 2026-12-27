import { lessonSchema, type Activity, type Lesson } from "@/activities/schema";
import { activityFromCells, subjectFrom } from "@/planning/cells";
import type { SubjectId } from "@/activities/subjects";

export type PlanLesson = Lesson & { stretch?: string };
export type PlanUnit = { subject: SubjectId; week: number; advanced: boolean; title: string; description: string; lessons: PlanLesson[] };

const LABEL = /^(minutes|goals|aim|needs|warm|note|also|stretch):\s*(.*)$/i;

export function parsePlanFile(text: string, file = "plan"): PlanUnit[] {
  const units: PlanUnit[] = [];
  let subject: SubjectId | null = null;
  let unit: PlanUnit | null = null;
  let lesson: { title: string; said: Record<string, string>; notes: string[]; activities: { type: string; title: string; prompt: string; lines: string[] }[] } | null = null;
  const fail = (n: number, why: string): never => {
    throw new Error(`${file}, line ${n}: ${why}`);
  };

  const finish = (n: number) => {
    if (!lesson || !unit) return;
    const l = lesson;
    const activities: Activity[] = l.activities.map((a, i) => {
      const r = activityFromCells(`a${i + 1}`, { type: a.type, title: a.title, prompt: a.prompt, content: a.lines.join("\n").trim() });
      return r.activity ?? fail(n, `"${l.title}", activity ${i + 1}: ${r.problem}`);
    });
    const r = lessonSchema.safeParse({
      subject: unit.subject,
      title: l.title,
      aim: l.said.aim,
      needs: l.said.needs,
      warmUp: l.said.warm,
      minutes: l.said.minutes ? Number(l.said.minutes) : undefined,
      teacherNotes: l.notes,
      objectives: (l.said.goals ?? "").split(/[,\s]+/).filter(Boolean),
      also: (l.said.also ?? "").split(",").map((s) => s.trim()).filter(Boolean).map((s) => subjectFrom(s) ?? fail(n, `no subject called "${s}"`)),
      activities,
    });
    if (!r.success) fail(n, `"${l.title}": ${r.error.issues[0].path.join(".")} ${r.error.issues[0].message}`);
    unit.lessons.push({ ...r.data!, ...(l.said.stretch ? { stretch: l.said.stretch } : {}) });
    lesson = null;
  };

  const lines = text.replace(/\r/g, "").split("\n");
  lines.forEach((line, i) => {
    const n = i + 1;
    const s = line.trim();
    if (!s) {
      // A gap between two verses is part of the poem.
      const now = lesson?.activities.at(-1);
      if (now?.lines.length && /^timed reading$/i.test(now.type)) now.lines.push("");
      return;
    }
    if (s.startsWith("### ")) {
      if (!unit) fail(n, "a lesson needs a unit above it");
      finish(n);
      lesson = { title: s.slice(4).trim(), said: {}, notes: [], activities: [] };
    } else if (s.startsWith("## ")) {
      finish(n);
      const m = /^## Week (\d+)(, advanced)?: (.+)$/.exec(s);
      if (!m || !subject) return fail(n, 'units look like "## Week 1: Counting to 10", under a subject');
      unit = { subject, week: Number(m[1]), advanced: Boolean(m[2]), title: m[3].trim(), description: "", lessons: [] };
      units.push(unit);
    } else if (s.startsWith("# ")) {
      finish(n);
      subject = subjectFrom(s.slice(2)) ?? fail(n, `no subject called "${s.slice(2)}"`);
      unit = null;
    } else if (lesson && s.startsWith("@")) {
      const m = /^@([^:]+):\s*(.+)$/.exec(s);
      if (!m) return fail(n, 'activities look like "@Talk: What did you notice?"');
      lesson.activities.push({ type: m[1].trim(), title: m[2].trim(), prompt: "", lines: [] });
    } else if (lesson?.activities.length) {
      const now = lesson.activities[lesson.activities.length - 1];
      if (s.startsWith("> ") && !now.lines.length) now.prompt = s.slice(2);
      else now.lines.push(s);
    } else if (lesson) {
      const m = LABEL.exec(s);
      if (!m) return fail(n, `"${s.slice(0, 40)}" needs a label such as "note:"`);
      if (m[1].toLowerCase() === "note") lesson.notes.push(m[2]);
      else lesson.said[m[1].toLowerCase()] = m[2];
    } else if (unit) unit.description = `${unit.description} ${s}`.trim();
  });
  finish(lines.length);
  return units;
}
