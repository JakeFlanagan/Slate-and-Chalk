// First go: the first marked try at each item on a day. Later tries don't count towards progress.

export type ScoredEvent = {
  id: number;
  lessonId: string | null;
  activityId: string | null;
  kind: string;
  item: string | null;
  value: unknown;
  correct: boolean | null;
  help: boolean;
  by: "child" | "teacher";
};

export type ItemResult = {
  key: string;
  attempts: { id: number; value: unknown; correct: boolean; by: "child" | "teacher" }[];
  firstGo: boolean | null;
  triesToCorrect: number | null;
  correctNow: boolean;
  helped: boolean;
};

const SCORED = new Set(["answer", "mark", "written"]);

export function liveEvents<T extends { id: number; kind: string; value: unknown }>(events: T[]): T[] {
  const voided = new Set<number>();
  for (const e of events) {
    if (e.kind === "void" && e.value && typeof e.value === "object" && "voids" in e.value) voided.add(Number((e.value as { voids: number }).voids));
  }
  return events.filter((e) => e.kind !== "void" && !voided.has(e.id));
}

export function scoreActivity(events: ScoredEvent[], lessonId: string, activityId: string): Map<string, ItemResult> {
  const out = new Map<string, ItemResult>();
  for (const e of liveEvents(events)) {
    if (e.lessonId !== lessonId || e.activityId !== activityId || e.item == null) continue;
    let r = out.get(e.item);
    if (!r) {
      r = { key: e.item, attempts: [], firstGo: null, triesToCorrect: null, correctNow: false, helped: false };
      out.set(e.item, r);
    }
    if (e.help) r.helped = true;
    if (!SCORED.has(e.kind) || e.correct == null) continue;
    r.attempts.push({ id: e.id, value: e.value, correct: e.correct, by: e.by });
    if (r.firstGo == null) r.firstGo = e.correct;
    if (r.triesToCorrect == null && e.correct) r.triesToCorrect = r.attempts.length;
    r.correctNow = e.correct;
  }
  return out;
}

export function firstGoSummary(results: Iterable<ItemResult>): { right: number; total: number } {
  let right = 0;
  let total = 0;
  for (const r of results) {
    if (r.firstGo == null) continue;
    total++;
    if (r.firstGo) right++;
  }
  return { right, total };
}

export function markedDone<T extends ScoredEvent>(events: T[], lessonId: string, activityId: string): T | undefined {
  return [...liveEvents(events)].reverse().find((e) => e.kind === "done" && e.lessonId === lessonId && e.activityId === activityId);
}

export type Mark = "done" | "partly" | "skipped";
export function markStatus(e: { value: unknown } | undefined): Mark | null {
  if (!e) return null;
  const s = (e.value as { status?: string } | null)?.status;
  return s === "partly" || s === "skipped" ? s : "done";
}
