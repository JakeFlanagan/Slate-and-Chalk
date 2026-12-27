"use client";

import { useMemo, type ReactNode } from "react";
import type { DayLesson } from "@/lib/days";
import { Ctx, type ActivityCtx } from "./context";
import type { useLiveDay } from "./live-client";
import type { Activity } from "./schema";
import { liveEvents, scoreActivity } from "./scoring";

type Live = ReturnType<typeof useLiveDay>;

export function ActivityProvider(props: {
  live: Live;
  lesson: DayLesson;
  activity: Activity;
  role: "child" | "teacher";
  canEdit: boolean;
  childName: string;
  children: ReactNode;
}) {
  const { live, lesson, activity, role, canEdit, childName } = props;
  const value = useMemo<ActivityCtx>(() => {
    const prefix = `${lesson.lessonId}.${activity.id}.`;
    const mine = liveEvents(live.events).filter((e) => e.lessonId === lesson.lessonId && e.activityId === activity.id);
    return {
      role,
      canEdit,
      childName,
      lesson,
      activity,
      events: mine,
      results: scoreActivity(live.events, lesson.lessonId, activity.id),
      evidence: live.evidence.filter((e) => e.activityId === activity.id && e.scheduledLessonId === lesson.scheduledId),
      key: (s) => prefix + s,
      get: <T,>(s: string, fallback: T) => (live.state[prefix + s] as T | undefined) ?? fallback,
      set: (s, v, d) => live.setState(prefix + s, v, d),
      log: (e) => live.post({ ...e, lessonId: lesson.lessonId, activityId: activity.id }),
      upload: (file, meta) => live.upload(file, { ...meta, lessonId: lesson.lessonId, activityId: activity.id }),
    };
  }, [live, lesson, activity, role, canEdit, childName]);
  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}

export { SUBJECT_COLOURS as SUBJECT_COLOUR, SUBJECT_NAMES as SUBJECT_NAME } from "./subjects";
