export const toMin = (t: string) => {
  const [h, m] = t.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const snap = (m: number, step = 5) => Math.round(m / step) * step;

export type Block = { id: string; weekday: number; startsAt: string; minutes: number };

export function clash(blocks: Block[], candidate: Omit<Block, "id"> & { id?: string }): Block | undefined {
  const s = toMin(candidate.startsAt);
  const e = s + candidate.minutes;
  return blocks.find((b) => b.id !== candidate.id && b.weekday === candidate.weekday && toMin(b.startsAt) < e && s < toMin(b.startsAt) + b.minutes);
}

export function validBlock(b: { startsAt: string; minutes: number }): string | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.startsAt)) return "Choose a start time.";
  if (!Number.isInteger(b.minutes) || b.minutes < 5 || b.minutes > 480) return "A block is between 5 minutes and 8 hours.";
  if (toMin(b.startsAt) + b.minutes > 24 * 60) return "That runs past midnight.";
  return null;
}

export type TemplateSeed = { kind: "lesson" | "break" | "routine"; subject?: string; label: string; minutes: number; also?: string[] };

export const COMPOUND_LESSONS: TemplateSeed[] = [
  { kind: "lesson", subject: "writing", label: "Story and writing", minutes: 45, also: ["reading", "art"] },
  { kind: "lesson", subject: "dt", label: "Cooking", minutes: 60, also: ["maths", "science", "pshe", "reading"] },
  { kind: "lesson", subject: "science", label: "Growing and measuring", minutes: 30, also: ["maths", "writing"] },
  { kind: "lesson", subject: "geography", label: "Weather watch", minutes: 15, also: ["maths", "science"] },
  { kind: "lesson", subject: "geography", label: "Map walk", minutes: 60, also: ["pe", "science", "maths"] },
  { kind: "lesson", subject: "dt", label: "Build and test", minutes: 45, also: ["science", "maths"] },
  { kind: "lesson", subject: "computing", label: "Program me (directions game)", minutes: 20, also: ["maths", "pe"] },
  { kind: "lesson", subject: "history", label: "Ask a grown-up (then and now)", minutes: 30, also: ["writing", "reading"] },
  { kind: "lesson", subject: "re", label: "Festival story and craft", minutes: 45, also: ["reading", "art", "pshe"] },
  { kind: "lesson", subject: "pshe", label: "Feelings story", minutes: 20, also: ["reading"] },
  { kind: "lesson", subject: "maths", label: "Playing shop", minutes: 20, also: ["pshe"] },
  { kind: "lesson", subject: "music", label: "Songs and dance", minutes: 20, also: ["pe"] },
];

export const DEFAULT_TEMPLATES: TemplateSeed[] = [
  { kind: "lesson", subject: "phonics", label: "Phonics", minutes: 25 },
  { kind: "lesson", subject: "maths", label: "Maths", minutes: 30 },
  { kind: "lesson", subject: "writing", label: "Writing", minutes: 20 },
  { kind: "lesson", subject: "reading", label: "Reading", minutes: 20 },
  { kind: "lesson", subject: "science", label: "Science", minutes: 30 },
  { kind: "lesson", subject: "history", label: "History", minutes: 30 },
  { kind: "lesson", subject: "geography", label: "Geography", minutes: 30 },
  { kind: "lesson", subject: "art", label: "Art", minutes: 30 },
  { kind: "lesson", subject: "music", label: "Music", minutes: 30 },
  { kind: "lesson", subject: "pe", label: "PE", minutes: 30 },
  { kind: "lesson", subject: "re", label: "RE", minutes: 30 },
  { kind: "lesson", subject: "computing", label: "Computing", minutes: 30 },
  { kind: "lesson", subject: "dt", label: "Design and technology", minutes: 45 },
  { kind: "lesson", subject: "pshe", label: "PSHE", minutes: 20 },
  ...COMPOUND_LESSONS,
  { kind: "break", label: "Movement break", minutes: 10 },
  { kind: "break", label: "Snack and outside play", minutes: 25 },
  { kind: "routine", label: "Story time", minutes: 15 },
  { kind: "routine", label: "Lunch", minutes: 45 },
  { kind: "routine", label: "Out of the house", minutes: 75 },
  { kind: "routine", label: "Quiet time", minutes: 60 },
  { kind: "routine", label: "Teeth and wash", minutes: 15, also: ["pshe"] },
];

export const KIND_COLOUR = { break: "#8fb8c9", routine: "#d8b98a" } as const;

export function weeklyCoverage(blocks: { kind: string; subject: string | null; alsoSubjects?: string[]; minutes: number }[]) {
  const out = new Map<string, { own: number; shared: number }>();
  const add = (s: string, k: "own" | "shared", m: number) => {
    const v = out.get(s) ?? { own: 0, shared: 0 };
    v[k] += m;
    out.set(s, v);
  };
  for (const b of blocks) {
    if (b.kind === "lesson" && b.subject) add(b.subject, "own", b.minutes);
    for (const s of b.alsoSubjects ?? []) if (s !== b.subject) add(s, "shared", b.minutes);
  }
  return out;
}
