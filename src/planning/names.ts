import { subjectName } from "@/activities/subjects";

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const slotTitle = (s: { kind: string; subject?: string | null; label?: string | null }) => (s.kind === "lesson" && s.subject ? subjectName(s.subject) : (s.label ?? "Break"));
