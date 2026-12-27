"use client";

import { createContext, useContext } from "react";
import type { EvidenceRow, LiveEventRow, DayLesson } from "@/lib/days";
import type { Activity } from "./schema";
import type { ItemResult } from "./scoring";
import type { EventPost } from "./live-client";

export type ActivityCtx<A extends Activity = Activity> = {
  role: "child" | "teacher";
  canEdit: boolean;
  childName: string;
  lesson: DayLesson;
  activity: A;
  events: LiveEventRow[];
  results: Map<string, ItemResult>;
  evidence: EvidenceRow[];
  key: (suffix: string) => string;
  get: <T>(suffix: string, fallback: T) => T;
  set: (suffix: string, value: unknown, debounceMs?: number) => void;
  log: (e: Omit<EventPost, "lessonId" | "activityId">) => Promise<LiveEventRow[]>;
  upload: (file: Blob, meta: { caption?: string; kind?: "photo" | "drawing" }) => Promise<EvidenceRow | null>;
};

export const Ctx = createContext<ActivityCtx | null>(null);

export function useActivity<A extends Activity>(): ActivityCtx<A> {
  const c = useContext(Ctx);
  if (!c) throw new Error("useActivity outside an activity");
  return c as unknown as ActivityCtx<A>;
}
