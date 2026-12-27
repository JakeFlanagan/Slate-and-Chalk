import { describe, expect, it } from "vitest";
import { firstGoes, graphemes, misspellings, skillsByWeek, timings, troubleList, workload, type ProgressEvent } from "./compute";

let n = 0;
const ev = (p: Partial<ProgressEvent>): ProgressEvent => ({
  id: ++n,
  date: "2026-10-05",
  lessonId: "L",
  scheduledLessonId: "S",
  activityId: "A",
  kind: "answer",
  item: null,
  value: null,
  correct: null,
  help: false,
  skill: "phonics.spelling",
  parts: null,
  createdAt: "2026-10-05T09:00:00Z",
  ...p,
});

const events: ProgressEvent[] = [
  ev({ item: "sheep", parts: ["sh", "ee", "p"], correct: true, value: ["sh", "ee", "p"] }),
  ev({ item: "high", parts: ["h", "igh"], correct: false, value: ["h", "i"] }),
  ev({ item: "high", parts: ["h", "igh"], correct: true }),
  ev({ date: "2026-10-12", item: "high", parts: ["h", "igh"], correct: false, value: ["h", "ie"], createdAt: "2026-10-12T09:00:00Z" }),
  ev({ item: "🍎 × 9", skill: "maths.counting", correct: false, value: 8, kind: "answer", createdAt: "2026-10-05T09:30:00Z", scheduledLessonId: "S2" }),
  ev({ id: 900, kind: "mark", item: "night", skill: "phonics.reading-words", correct: false }),
  ev({ kind: "void", value: { voids: 900 } }),
  ev({ kind: "time", value: 38.4, skill: "reading.fluency", createdAt: "2026-10-05T09:20:00Z" }),
  ev({ kind: "misspell", item: "three", value: "free", skill: "writing.sentences" }),
  ev({ kind: "mood", lessonId: null, value: "amber" }),
  ev({ kind: "mood", value: "green", createdAt: "2026-10-05T09:25:00Z" }),
  ev({ kind: "help", item: "bright", help: true, createdAt: "2026-10-05T09:10:00Z" }),
];

describe("progress", () => {
  const goes = firstGoes(events);

  it("counts only the first marked attempt per item per day, ignoring undone marks", () => {
    expect(goes.map((g) => `${g.date} ${g.item} ${g.correct}`)).toEqual([
      "2026-10-05 sheep true",
      "2026-10-05 high false",
      "2026-10-12 high false",
      "2026-10-05 🍎 × 9 false",
    ]);
  });

  it("lists what's worth another go, newest first, with what was said", () => {
    expect(troubleList(goes)).toEqual([
      { skill: "phonics.spelling", item: "high", lastDate: "2026-10-12", said: "h·ie", right: 0, tries: 2 },
      { skill: "maths.counting", item: "🍎 × 9", lastDate: "2026-10-05", said: "8", right: 0, tries: 1 },
    ]);
  });

  it("scores each phonics sound across words", () => {
    const g = graphemes(goes);
    expect(g.find((x) => x.grapheme === "igh")).toEqual({ grapheme: "igh", right: 0, total: 2, missed: ["high"] });
    expect(g.find((x) => x.grapheme === "ee")).toEqual({ grapheme: "ee", right: 1, total: 1, missed: [] });
    expect(g[0].right / g[0].total).toBeLessThanOrEqual(g[g.length - 1].right / g[g.length - 1].total);
  });

  it("groups skills by week", () => {
    const s = skillsByWeek(goes).find((x) => x.skill === "phonics.spelling")!;
    expect(s.weeks).toEqual([
      { week: "2026-10-05", right: 1, total: 2 },
      { week: "2026-10-12", right: 0, total: 1 },
    ]);
  });

  it("collects timings and misspellings", () => {
    expect(timings(events)).toEqual([{ date: "2026-10-05", activityId: "A", skill: "reading.fluency", seconds: 38.4 }]);
    expect(misspellings(events)).toEqual([{ date: "2026-10-05", word: "three", wrote: "free" }]);
  });

  it("works out each day's minutes, help and feelings", () => {
    const w = workload(events);
    expect(w[0]).toMatchObject({ date: "2026-10-05", minutes: 25, helps: 1, checkIn: "amber", moods: ["green"], lessons: 2 });
  });
});
