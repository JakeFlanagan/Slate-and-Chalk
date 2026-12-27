import { eachDay, weekday, type ISODate } from "./dates";

export type Slot = { id: string; weekday: number; startsAt: string; minutes: number; subject: string };

export type Assignment = {
  id: string;
  subject: string;
  startsOn: ISODate;
  lessons: string[];
};

export type Placement = { assignmentId: string; lessonId: string; date: ISODate; slotId: string; startsAt: string };

export type PlanInput = {
  slots: Slot[];
  assignments: Assignment[];
  from: ISODate;
  until: ISODate;
  isOpen: (date: ISODate) => boolean;
  occupied: Set<string>;
};

export type PlanResult = { placements: Placement[]; unplaced: { assignmentId: string; lessonIds: string[] }[] };

export function plan(input: PlanInput): PlanResult {
  const occupied = new Set(input.occupied);
  const placements: Placement[] = [];
  const unplaced: PlanResult["unplaced"] = [];
  const byDay = new Map<number, Slot[]>();
  for (const s of [...input.slots].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    byDay.set(s.weekday, [...(byDay.get(s.weekday) ?? []), s]);
  }
  const ordered = [...input.assignments].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  for (const a of ordered) {
    let i = 0;
    const start = a.startsOn > input.from ? a.startsOn : input.from;
    for (const date of eachDay(start, input.until)) {
      if (i >= a.lessons.length) break;
      if (!input.isOpen(date)) continue;
      for (const slot of byDay.get(weekday(date)) ?? []) {
        if (i >= a.lessons.length) break;
        if (slot.subject !== a.subject) continue;
        const key = `${date}|${slot.id}`;
        if (occupied.has(key)) continue;
        occupied.add(key);
        placements.push({ assignmentId: a.id, lessonId: a.lessons[i++], date, slotId: slot.id, startsAt: slot.startsAt });
      }
    }
    if (i < a.lessons.length) unplaced.push({ assignmentId: a.id, lessonIds: a.lessons.slice(i) });
  }
  return { placements, unplaced };
}
