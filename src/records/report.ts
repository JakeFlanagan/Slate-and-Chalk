import { and, asc, eq, gte, lte } from "drizzle-orm";
import { activityLog, evidence, lessons, objectiveStatus, objectives, readingLog, reportNotes, scheduledLessons, days } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { liveEvents } from "@/activities/scoring";
import { lessonsBetween } from "@/plan/overview";
import { firstGoes, troubleList, type ProgressEvent } from "@/progress/compute";
import { childEvents } from "@/progress/load";
import type { ISODate } from "@/plan/dates";

export type ReportKind = "week" | "half_term";

export type ReportLesson = {
  scheduledId: string;
  date: ISODate;
  title: string;
  subject: string;
  also: string[];
  status: string;
  right: number;
  total: number;
  minutes: number;
  mood: string | null;
};

export type ReportEvidence = { id: string; date: ISODate; subject: string | null; caption: string | null; mime: string; storageKey: string };

export type Report = {
  kind: ReportKind;
  child: { id: string; name: string };
  from: ISODate;
  to: ISODate;
  title: string;
  days: { date: ISODate; checkIn: string | null; notes: string | null; lessons: ReportLesson[] }[];
  evidence: ReportEvidence[];
  reading: { readOn: ISODate; title: string; author: string | null; mode: string; notes: string | null }[];
  activities: { happenedOn: ISODate; kind: string; title: string; minutes: number | null; notes: string | null }[];
  subjects: { subject: string; done: number; planned: number; minutes: number }[];
  secured: { code: string; text: string; status: string; on: ISODate | null }[];
  trouble: { item: string; skill: string }[];
  notes: Record<string, string>;
};

export const REVIEW_SECTIONS = [
  { id: "english", name: "English", subjects: ["phonics", "reading", "writing"] },
  { id: "maths", name: "Maths", subjects: ["maths"] },
  { id: "science", name: "Science", subjects: ["science"] },
  { id: "topic", name: "Topic", subjects: ["history", "geography"] },
  { id: "other", name: "Other subjects", subjects: null },
  { id: "wellbeing", name: "Wellbeing and social", subjects: [] },
  { id: "strengths", name: "Strengths", subjects: [] },
  { id: "next", name: "Next steps", subjects: [] },
  { id: "voice", name: "In their own words", subjects: [] },
] as const;

export const WEEK_SECTIONS = [
  { id: "summary", name: "How the week went" },
  { id: "next", name: "Next week" },
] as const;

export function sectionFor(subject: string): string {
  for (const s of REVIEW_SECTIONS) if (s.subjects && (s.subjects as readonly string[]).includes(subject)) return s.id;
  return "other";
}

export function lessonFacts(events: ProgressEvent[]) {
  const out = new Map<string, { first: number; last: number; mood: string | null }>();
  for (const e of liveEvents(events)) {
    if (!e.scheduledLessonId) continue;
    const t = Date.parse(e.createdAt);
    const f = out.get(e.scheduledLessonId) ?? { first: t, last: t, mood: null };
    f.first = Math.min(f.first, t);
    f.last = Math.max(f.last, t);
    if (e.kind === "mood") f.mood = String(e.value);
    out.set(e.scheduledLessonId, f);
  }
  return new Map([...out].map(([k, v]) => [k, { minutes: Math.round((v.last - v.first) / 60000), mood: v.mood }]));
}

export async function buildReport(
  tx: Tx,
  opts: { kind: ReportKind; child: { id: string; name: string }; from: ISODate; to: ISODate; title: string },
): Promise<Report> {
  const { child, from, to } = opts;
  const events = (await childEvents(tx, child.id, from)).filter((e) => e.date <= to);
  const facts = lessonFacts(events);
  const goes = firstGoes(events);
  const score = new Map<string, { right: number; total: number }>();
  for (const g of goes) {
    const k = `${g.date}|${g.lessonId}`;
    const s = score.get(k) ?? { right: 0, total: 0 };
    s.total++;
    if (g.correct) s.right++;
    score.set(k, s);
  }
  const lines = await lessonsBetween(tx, child.id, from, to);
  const lessonIds = new Map(
    (
      await tx
        .select({ id: scheduledLessons.id, lessonId: scheduledLessons.lessonId })
        .from(scheduledLessons)
        .innerJoin(days, eq(days.id, scheduledLessons.dayId))
        .where(and(eq(scheduledLessons.childId, child.id), gte(days.date, from), lte(days.date, to)))
    ).map((r) => [r.id, r.lessonId]),
  );
  const dayRows = await tx
    .select()
    .from(days)
    .where(and(eq(days.childId, child.id), gte(days.date, from), lte(days.date, to)))
    .orderBy(asc(days.date));
  const checkIns = new Map<string, string>();
  for (const e of liveEvents(events)) if (e.kind === "mood" && !e.lessonId && !checkIns.has(e.date)) checkIns.set(e.date, String(e.value));

  const reportLessons: ReportLesson[] = lines
    .filter((l) => l.status !== "moved")
    .map((l) => {
      const f = facts.get(l.scheduledId);
      const s = score.get(`${l.date}|${lessonIds.get(l.scheduledId)}`);
      return {
        scheduledId: l.scheduledId,
        date: l.date,
        title: l.title,
        subject: l.subject,
        also: l.also,
        status: l.status,
        right: s?.right ?? 0,
        total: s?.total ?? 0,
        minutes: f?.minutes ?? 0,
        mood: f?.mood ?? null,
      };
    });
  const dates = [...new Set([...dayRows.map((d) => d.date), ...reportLessons.map((l) => l.date)])].sort();
  const outDays = dates.map((date) => {
    const d = dayRows.find((r) => r.date === date);
    return { date, checkIn: checkIns.get(date) ?? null, notes: d?.notes ?? null, lessons: reportLessons.filter((l) => l.date === date) };
  });

  const ev = await tx
    .select({ e: evidence, lessonSubject: lessons.subject })
    .from(evidence)
    .leftJoin(scheduledLessons, eq(scheduledLessons.id, evidence.scheduledLessonId))
    .leftJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
    .where(and(eq(evidence.childId, child.id), gte(evidence.takenOn, from), lte(evidence.takenOn, to)))
    .orderBy(asc(evidence.takenOn), asc(evidence.createdAt));

  const reading = await tx
    .select()
    .from(readingLog)
    .where(and(eq(readingLog.childId, child.id), gte(readingLog.readOn, from), lte(readingLog.readOn, to)))
    .orderBy(asc(readingLog.readOn));
  const acts = await tx
    .select()
    .from(activityLog)
    .where(and(eq(activityLog.childId, child.id), gte(activityLog.happenedOn, from), lte(activityLog.happenedOn, to)))
    .orderBy(asc(activityLog.happenedOn));
  const secured = await tx
    .select({ code: objectives.code, text: objectives.text, status: objectiveStatus.status, on: objectiveStatus.statusOn })
    .from(objectiveStatus)
    .innerJoin(objectives, eq(objectives.id, objectiveStatus.objectiveId))
    .where(and(eq(objectiveStatus.childId, child.id), gte(objectiveStatus.statusOn, from), lte(objectiveStatus.statusOn, to)))
    .orderBy(asc(objectives.code));
  const [note] = await tx
    .select()
    .from(reportNotes)
    .where(and(eq(reportNotes.childId, child.id), eq(reportNotes.kind, opts.kind), eq(reportNotes.startsOn, from)));

  return {
    kind: opts.kind,
    child,
    from,
    to,
    title: opts.title,
    days: outDays,
    evidence: ev.map(({ e, lessonSubject }) => ({
      id: e.id,
      date: e.takenOn,
      subject: e.subject ?? lessonSubject ?? null,
      caption: e.caption,
      mime: e.mime,
      storageKey: e.storageKey,
    })),
    reading: reading.map((r) => ({ readOn: r.readOn, title: r.title, author: r.author, mode: r.mode, notes: r.notes })),
    activities: acts.map((a) => ({ happenedOn: a.happenedOn, kind: a.kind, title: a.title, minutes: a.minutes, notes: a.notes })),
    subjects: subjectTotals(reportLessons),
    secured: secured.filter((s) => s.status !== "not_started"),
    trouble: troubleList(goes)
      .slice(0, 12)
      .map((t) => ({ item: t.item, skill: t.skill })),
    notes: note?.sections ?? {},
  };
}

export function subjectTotals(ls: ReportLesson[]) {
  const out = new Map<string, { subject: string; done: number; planned: number; minutes: number }>();
  for (const l of ls) {
    for (const s of [l.subject, ...l.also]) {
      const v = out.get(s) ?? { subject: s, done: 0, planned: 0, minutes: 0 };
      v.planned++;
      if (l.status === "done") {
        v.done++;
        if (s === l.subject) v.minutes += l.minutes;
      }
      out.set(s, v);
    }
  }
  return [...out.values()].sort((a, b) => b.done - a.done || a.subject.localeCompare(b.subject));
}

