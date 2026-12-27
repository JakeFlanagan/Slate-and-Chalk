import { liveEvents } from "@/activities/scoring";
import { mondayOf } from "@/plan/dates";

export type ProgressEvent = {
  id: number;
  date: string; // the day's date
  lessonId: string | null;
  scheduledLessonId: string | null;
  activityId: string | null;
  kind: string;
  item: string | null;
  value: unknown;
  correct: boolean | null;
  help: boolean;
  skill: string | null;
  parts: string[] | null;
  createdAt: string;
};

export type FirstGo = { date: string; skill: string; item: string; correct: boolean; parts: string[] | null; wrong: unknown; lessonId: string | null; activityId: string | null };

const SCORED = new Set(["answer", "mark", "written"]);

export function firstGoes(events: ProgressEvent[]): FirstGo[] {
  const out: FirstGo[] = [];
  const seen = new Set<string>();
  for (const e of liveEvents(events)) {
    if (!SCORED.has(e.kind) || e.correct == null || e.item == null) continue;
    const key = `${e.date}|${e.lessonId}|${e.activityId}|${e.item}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ date: e.date, skill: e.skill ?? "other", item: e.item, correct: e.correct, parts: e.parts, wrong: e.correct ? null : e.value, lessonId: e.lessonId, activityId: e.activityId });
  }
  return out;
}

export function troubleList(goes: FirstGo[]) {
  const byItem = new Map<string, FirstGo[]>();
  for (const g of goes) {
    const k = `${g.skill}|${g.item}`;
    byItem.set(k, [...(byItem.get(k) ?? []), g]);
  }
  const out: { skill: string; item: string; lastDate: string; said: string | null; right: number; tries: number }[] = [];
  for (const list of byItem.values()) {
    const last = list[list.length - 1];
    if (last.correct) continue;
    out.push({
      skill: last.skill,
      item: last.item,
      lastDate: last.date,
      said: last.wrong == null ? null : Array.isArray(last.wrong) ? last.wrong.join("·") : typeof last.wrong === "object" ? null : String(last.wrong),
      right: list.filter((g) => g.correct).length,
      tries: list.length,
    });
  }
  return out.sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.item.localeCompare(b.item));
}

export function graphemes(goes: FirstGo[]) {
  const out = new Map<string, { right: number; total: number; missed: Set<string> }>();
  for (const g of goes) {
    if (!g.parts || !g.skill.startsWith("phonics")) continue;
    for (const p of new Set(g.parts.map((x) => x.toLowerCase()))) {
      const v = out.get(p) ?? { right: 0, total: 0, missed: new Set<string>() };
      v.total++;
      if (g.correct) v.right++;
      else v.missed.add(g.item);
      out.set(p, v);
    }
  }
  return [...out.entries()]
    .map(([grapheme, v]) => ({ grapheme, right: v.right, total: v.total, missed: [...v.missed] }))
    .sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total || a.grapheme.localeCompare(b.grapheme));
}

export function skillsByWeek(goes: FirstGo[]) {
  const out = new Map<string, Map<string, { right: number; total: number }>>();
  for (const g of goes) {
    const week = mondayOf(g.date);
    const s = out.get(g.skill) ?? new Map();
    const v = s.get(week) ?? { right: 0, total: 0 };
    v.total++;
    if (g.correct) v.right++;
    s.set(week, v);
    out.set(g.skill, s);
  }
  return [...out.entries()]
    .map(([skill, weeks]) => {
      const list = [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ week, ...v }));
      const all = list.reduce((a, w) => ({ right: a.right + w.right, total: a.total + w.total }), { right: 0, total: 0 });
      return { skill, weeks: list, ...all };
    })
    .sort((a, b) => b.total - a.total);
}

export function timings(events: ProgressEvent[]) {
  return liveEvents(events)
    .filter((e) => e.kind === "time" && typeof e.value === "number")
    .map((e) => ({ date: e.date, activityId: e.activityId, skill: e.skill, seconds: e.value as number }));
}

export function misspellings(events: ProgressEvent[]) {
  return liveEvents(events)
    .filter((e) => e.kind === "misspell" && e.item)
    .map((e) => ({ date: e.date, word: e.item!, wrote: String(e.value ?? "") }))
    .reverse();
}

export function workload(events: ProgressEvent[]) {
  const days = new Map<string, { date: string; minutes: number; helps: number; checkIn: string | null; moods: string[]; lessons: Set<string> }>();
  const spans = new Map<string, { date: string; first: number; last: number }>();
  for (const e of liveEvents(events)) {
    const d = days.get(e.date) ?? { date: e.date, minutes: 0, helps: 0, checkIn: null, moods: [], lessons: new Set<string>() };
    if (e.help) d.helps++;
    if (e.kind === "mood") {
      if (e.lessonId) d.moods.push(String(e.value));
      else d.checkIn ??= String(e.value);
    }
    if (e.scheduledLessonId) {
      d.lessons.add(e.scheduledLessonId);
      const t = Date.parse(e.createdAt);
      const key = `${e.date}|${e.scheduledLessonId}`;
      const s = spans.get(key) ?? { date: e.date, first: t, last: t };
      s.first = Math.min(s.first, t);
      s.last = Math.max(s.last, t);
      spans.set(key, s);
    }
    days.set(e.date, d);
  }
  for (const s of spans.values()) days.get(s.date)!.minutes += Math.round((s.last - s.first) / 60000);
  return [...days.values()]
    .map((d) => ({ date: d.date, minutes: d.minutes, helps: d.helps, checkIn: d.checkIn, moods: d.moods, lessons: d.lessons.size }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
