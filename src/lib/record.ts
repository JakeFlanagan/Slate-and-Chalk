import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { days, events, liveState, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { itemsOf, skillOf } from "@/activities/items";
import { judge } from "@/activities/judge";
import { checkWriting } from "@/activities/writing";
import { loadDay, toLiveEvent, type DayActor, type LiveEventRow } from "./days";
import { notify } from "./live";

export const ACTIVITY_MARKS = ["done", "partly", "skipped"] as const;
export type ActivityMark = (typeof ACTIVITY_MARKS)[number];

const CHILD_KINDS = ["answer", "help", "time", "mood", "done", "open"] as const;
const TEACHER_KINDS = ["mark", "written", "void", "time", "done", "help", "answer"] as const;

export const eventInput = z.object({
  lessonId: z.string().uuid().nullable().optional(),
  activityId: z.string().max(40).nullable().optional(),
  kind: z.enum([...new Set([...CHILD_KINDS, ...TEACHER_KINDS])] as [string, ...string[]]),
  item: z.string().max(300).nullable().optional(),
  value: z.unknown().optional(),
  correct: z.boolean().nullable().optional(),
});
export type EventInput = z.infer<typeof eventInput>;

export async function recordEvent(actor: DayActor, dayId: string, input: EventInput): Promise<LiveEventRow[] | { error: string }> {
  const kind = input.kind;
  if (actor.type === "child" && !(CHILD_KINDS as readonly string[]).includes(kind)) return { error: "not allowed" };
  if (actor.type === "teacher" && !actor.canEdit) return { error: "Viewers can't mark work." };

  return withHousehold(actor.householdId, async (tx) => {
    const day = await loadDay(tx, dayId);
    if (!day) return { error: "no such day" };

    const lesson = input.lessonId ? day.lessons.find((l) => l.lessonId === input.lessonId) : undefined;
    if (input.lessonId && !lesson) return { error: "that lesson isn't on this day" };
    const activity = lesson && input.activityId ? lesson.activities.find((a) => a.id === input.activityId) : undefined;
    if (input.activityId && !activity) return { error: "no such activity" };
    const item = activity && input.item != null ? itemsOf(activity).find((i) => i.key === input.item) : undefined;

    const base = {
      householdId: actor.householdId,
      childId: day.child.id,
      dayId,
      scheduledLessonId: lesson?.scheduledId ?? null,
      lessonId: lesson?.lessonId ?? null,
      activityId: activity?.id ?? null,
      by: actor.type,
      actorUserId: actor.type === "teacher" ? actor.userId : null,
      skill: lesson && activity ? skillOf(lesson.subject, activity) : null,
      objectiveCodes: activity?.objectives ?? lesson?.objectives ?? [],
      parts: item?.parts ?? null,
    };

    const rows: (typeof events.$inferInsert)[] = [];
    switch (kind) {
      case "answer": {
        if (!activity || input.item == null) return { error: "an answer needs an activity and item" };
        if (!item && activity.type !== "sort") return { error: "no such item" };
        rows.push({ ...base, kind, item: input.item, value: input.value ?? null, correct: judge(activity, input.item, input.value) });
        break;
      }
      case "mark": {
        if (!item || typeof input.correct !== "boolean") return { error: "a mark needs an item and right or wrong" };
        rows.push({ ...base, kind, item: item.key, value: input.value ?? null, correct: input.correct });
        break;
      }
      case "help": {
        if (input.item == null) return { error: "help needs an item" };
        rows.push({ ...base, kind, item: input.item, help: true, correct: null });
        break;
      }
      case "written": {
        if (!activity || activity.type !== "paper") return { error: "writing belongs to a paper activity" };
        const text = String(input.value ?? "").slice(0, 2000);
        const key = itemsOf(activity)[0].key;
        if (activity.say) {
          const check = checkWriting(activity.say, text);
          rows.push({ ...base, kind, item: key, value: { text, check }, correct: check.exact });
          for (const m of check.misspellings)
            rows.push({ ...base, kind: "misspell", item: m.target.toLowerCase(), value: m.wrote, correct: null, parts: null });
        } else {
          rows.push({ ...base, kind, item: key, value: { text }, correct: null });
        }
        break;
      }
      case "time": {
        const s = Number(input.value);
        if (!Number.isFinite(s) || s <= 0 || s > 3600) return { error: "bad time" };
        rows.push({ ...base, kind, item: null, value: Math.round(s * 10) / 10, correct: null });
        break;
      }
      case "mood": {
        if (!["green", "amber", "red"].includes(String(input.value))) return { error: "mood is green, amber or red" };
        rows.push({ ...base, kind, item: null, value: input.value, correct: null });
        break;
      }
      case "done": {
        let value: unknown = null;
        if (activity) {
          const status = (input.value as { status?: unknown } | undefined)?.status ?? "done";
          if (!ACTIVITY_MARKS.includes(status as ActivityMark)) return { error: "unknown mark" };
          if (actor.type === "child") return { error: "not allowed" };
          value = { status };
        }
        rows.push({ ...base, kind, item: null, value, correct: null });
        break;
      }
      case "open":
        rows.push({ ...base, kind, item: input.item ?? null, value: input.value ?? null, correct: null });
        break;
      case "void": {
        const target = Number((input.value as { voids?: unknown } | undefined)?.voids);
        const [t] = await tx.select({ id: events.id }).from(events).where(and(eq(events.id, target), eq(events.dayId, dayId)));
        if (!t) return { error: "nothing to undo" };
        rows.push({ ...base, kind, item: input.item ?? null, value: { voids: target }, correct: null });
        break;
      }
    }

    const inserted = await tx.insert(events).values(rows).returning();
    for (const e of inserted) await notify(tx, { d: dayId, t: "event", id: e.id });

    if (day.status === "planned") {
      await tx.update(days).set({ status: "in_progress" }).where(eq(days.id, dayId));
      await notify(tx, { d: dayId, t: "day" });
    }
    if (lesson && kind === "open") {
      await tx.update(scheduledLessons).set({ startedAt: new Date() }).where(and(eq(scheduledLessons.id, lesson.scheduledId), isNull(scheduledLessons.startedAt)));
    }
    if (lesson && kind === "done" && !input.activityId) {
      await tx.update(scheduledLessons).set({ status: "done", finishedAt: new Date() }).where(eq(scheduledLessons.id, lesson.scheduledId));
      await notify(tx, { d: dayId, t: "day" });
    }
    return inserted.map(toLiveEvent);
  });
}

export const stateInput = z.object({ key: z.string().regex(/^[\w.:-]{1,120}$/), value: z.unknown() });

export async function setState(actor: DayActor, dayId: string, key: string, value: unknown): Promise<{ ok: true } | { error: string }> {
  if (actor.type === "teacher" && !actor.canEdit) return { error: "Viewers can't change the lesson." };
  if (actor.type === "child" && (key === "goto" || key.startsWith("teacher."))) return { error: "not allowed" };
  if (JSON.stringify(value ?? null).length > 20_000) return { error: "too large" };
  return withHousehold(actor.householdId, async (tx) => {
    const [d] = await tx.select({ id: days.id }).from(days).where(eq(days.id, dayId));
    if (!d) return { error: "no such day" };
    await tx
      .insert(liveState)
      .values({ householdId: actor.householdId, dayId, key, value: value ?? null })
      .onConflictDoUpdate({ target: [liveState.dayId, liveState.key], set: { value: value ?? null, updatedAt: new Date() } });
    await notify(tx, { d: dayId, t: "state", k: key });
    return { ok: true as const };
  });
}
