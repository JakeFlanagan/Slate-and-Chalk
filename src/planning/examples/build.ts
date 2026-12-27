import type { z } from "zod";
import type { SubjectId } from "@/activities/subjects";
import type { unitSchema } from "@/activities/schema";

export type UnitDraft = z.input<typeof unitSchema>;
export type LessonDraft = UnitDraft["lessons"][number];
export type ActivityDraft = LessonDraft["activities"][number];
type Extra = { prompt?: string; teacher?: string };

// Each question is [question, right answer, wrong answers...]. The right answer moves about so it can't be guessed by position.
type Question = [string, string | number, ...(string | number)[]];

const place = (prompt: string, i: number, n: number) => ([...prompt].reduce((t, c) => t + c.charCodeAt(0), 0) + i) % n;

export const choose = (id: string, title: string, questions: Question[], extra: Extra = {}): ActivityDraft => ({
  id,
  type: "choose",
  title,
  items: questions.map(([prompt, answer, ...wrong], i) => {
    const options = [...wrong];
    options.splice(place(prompt, i, wrong.length + 1), 0, answer);
    return { prompt, options, answer };
  }),
  ...extra,
});

export const pad = (id: string, title: string, max: number, questions: [string, number][], extra: Extra = {}): ActivityDraft => ({
  id,
  type: "pad",
  title,
  max,
  items: questions.map(([prompt, answer]) => ({ prompt, answer })),
  ...extra,
});

export const count = (id: string, title: string, max: number, groups: [string, number][], extra: Extra = {}): ActivityDraft => ({
  id,
  type: "pad",
  title,
  max,
  items: groups.map(([show, n]) => ({ show, count: n, answer: n })),
  ...extra,
});

export const sort = (id: string, title: string, groups: Record<string, string[]>, extra: Extra = {}): ActivityDraft => {
  const bins = Object.keys(groups).map((label, i) => ({ key: "abcd"[i], label }));
  const items: { text: string; bin: string }[] = [];
  const longest = Math.max(...Object.values(groups).map((g) => g.length));
  for (let i = 0; i < longest; i++) Object.values(groups).forEach((g, b) => g[i] && items.push({ text: g[i], bin: bins[b].key }));
  return { id, type: "sort", title, bins, items, ...extra };
};

export const talk = (id: string, title: string, fields: string[], extra: Extra = {}): ActivityDraft => ({ id, type: "talk", title, fields, ...extra });
export const info = (id: string, title: string, text: string, bullets?: string[], extra: Extra = {}): ActivityDraft => ({ id, type: "info", title, text, ...(bullets ? { bullets } : {}), ...extra });
export const challenge = (id: string, title: string, text: string, extra: Extra = {}): ActivityDraft => ({ id, type: "challenge", title, text, ...extra });
export const draw = (id: string, title: string, canvases: string[], extra: Extra = {}): ActivityDraft => ({ id, type: "draw", title, canvases, ...extra });
export const paper = (id: string, title: string, checklist: string[], extra: Extra & { say?: string; starters?: string[] } = {}): ActivityDraft => ({ id, type: "paper", title, checklist, ...extra });
export const flash = (id: string, title: string, items: string[], extra: Extra = {}): ActivityDraft => ({ id, type: "flash", title, items, ...extra });
export const sentences = (id: string, title: string, items: string[], extra: Extra = {}): ActivityDraft => ({ id, type: "sentences", title, items, ...extra });

const split = (words: string) => words.split(" ").map((w) => w.split("/"));
export const words = (id: string, title: string, list: string, extra: Extra = {}): ActivityDraft => ({ id, type: "words", title, items: split(list), ...extra });
export const spell = (id: string, title: string, list: string, extra: Extra = {}): ActivityDraft => ({ id, type: "spell", title, items: split(list), ...extra });

type Plan = {
  aim: string;
  needs: string;
  warmUp: string;
  minutes: number;
  say: string;
  watch: string;
  easier: string;
  stretch: string;
  codes?: string[];
  also?: SubjectId[];
  activities: ActivityDraft[];
};

export const lesson = (subject: SubjectId, title: string, p: Plan): LessonDraft => ({
  subject,
  title,
  aim: p.aim,
  needs: p.needs,
  warmUp: p.warmUp,
  minutes: p.minutes,
  teacherNotes: [`Say: ${p.say}`, `Watch for: ${p.watch}`, `Make it easier: ${p.easier}`, `Stretch: ${p.stretch}`],
  objectives: p.codes ?? [],
  also: p.also ?? [],
  activities: p.activities,
});

export const unit = (subject: SubjectId, title: string, description: string, lessons: LessonDraft[]): UnitDraft => ({
  subject,
  title,
  description,
  objectives: [...new Set(lessons.flatMap((l) => l.objectives ?? []))],
  lessons,
});
