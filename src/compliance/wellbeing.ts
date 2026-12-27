import { addDays, mondayOf, type ISODate } from "@/plan/dates";

type Day = { date: string; minutes: number; helps: number; checkIn: string | null; moods: string[]; lessons: number };
type Act = { happenedOn: string; kind: string; minutes: number | null };

export type WellbeingWeek = {
  week: ISODate;
  checkIns: { date: string; mood: string }[];
  moods: Record<"green" | "amber" | "red", number>;
  lessonDays: number;
  minutes: number;
  helps: number;
  social: number; // count of social and club entries
  physicalMinutes: number;
};

export function wellbeingWeeks(days: Day[], acts: Act[], today: ISODate, weeks = 12): WellbeingWeek[] {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  const out: WellbeingWeek[] = [];
  for (let w = 0; w < weeks; w++) {
    const week = addDays(first, 7 * w);
    const end = addDays(week, 6);
    const inWeek = days.filter((d) => d.date >= week && d.date <= end);
    const a = acts.filter((x) => x.happenedOn >= week && x.happenedOn <= end);
    const moods = { green: 0, amber: 0, red: 0 };
    for (const d of inWeek) for (const m of d.moods) if (m in moods) moods[m as keyof typeof moods]++;
    out.push({
      week,
      checkIns: inWeek.filter((d) => d.checkIn).map((d) => ({ date: d.date, mood: d.checkIn! })),
      moods,
      lessonDays: inWeek.filter((d) => d.lessons > 0).length,
      minutes: inWeek.reduce((s, d) => s + d.minutes, 0),
      helps: inWeek.reduce((s, d) => s + d.helps, 0),
      social: a.filter((x) => x.kind === "social" || x.kind === "club").length,
      physicalMinutes: a.filter((x) => x.kind === "physical" || x.kind === "club").reduce((s, x) => s + (x.minutes ?? 0), 0),
    });
  }
  return out.reverse();
}
