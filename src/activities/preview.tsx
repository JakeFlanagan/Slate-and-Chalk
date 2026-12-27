"use client";

import { useMemo, useRef, useState } from "react";
import type { DayLesson, EvidenceRow, LiveEventRow } from "@/lib/days";
import { Ctx, type ActivityCtx } from "./context";
import { judge } from "./judge";
import { VIEWS } from "./registry";
import type { Activity, Lesson } from "./schema";
import { liveEvents, scoreActivity } from "./scoring";

export function ActivityPreview({ lesson, activity, childName }: { lesson: Lesson; activity: Activity; childName: string }) {
  const [events, setEvents] = useState<LiveEventRow[]>([]);
  const [state, setState] = useState<Record<string, unknown>>({});
  const [evidence, setEvidence] = useState<EvidenceRow[]>([]);
  const next = useRef(1);
  const value = useMemo<ActivityCtx>(() => {
    const dayLesson: DayLesson = { ...lesson, lessonId: "preview", scheduledId: "preview", status: "planned", position: 0 };
    const key = (s: string) => `preview.${activity.id}.${s}`;
    return {
      role: "child",
      canEdit: true,
      childName,
      lesson: dayLesson,
      activity,
      events: liveEvents(events),
      results: scoreActivity(events, "preview", activity.id),
      evidence,
      key,
      get: <T,>(s: string, fallback: T) => (state[key(s)] as T | undefined) ?? fallback,
      set: (s, v) => setState((prev) => ({ ...prev, [key(s)]: v })),
      log: async (e) => {
        const row: LiveEventRow = {
          id: next.current++,
          lessonId: "preview",
          activityId: activity.id,
          kind: e.kind,
          item: e.item ?? null,
          value: e.value ?? null,
          correct: e.kind === "answer" && e.item != null ? judge(activity, e.item, e.value) : (e.correct ?? null),
          help: e.kind === "help",
          by: "child",
          createdAt: new Date().toISOString(),
        };
        setEvents((prev) => [...prev, row]);
        return [row];
      },
      upload: async (file, meta) => {
        const row: EvidenceRow = {
          id: `preview-${next.current++}`,
          scheduledLessonId: "preview",
          activityId: activity.id,
          kind: meta.kind ?? "photo",
          caption: meta.caption ?? null,
          url: URL.createObjectURL(file),
          createdAt: new Date().toISOString(),
        };
        setEvidence((prev) => [...prev, row]);
        return row;
      },
    };
  }, [lesson, activity, childName, events, state, evidence]);
  const View = VIEWS[activity.type].child;
  return (
    <Ctx.Provider value={value}>
      <View />
    </Ctx.Provider>
  );
}
