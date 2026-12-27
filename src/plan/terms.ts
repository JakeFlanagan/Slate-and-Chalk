import { addDays, easterSunday, nextWeekday, type ISODate } from "./dates";

export type TermDraft = { name: string; kind: "half_term" | "holiday"; startsOn: ISODate; endsOn: ISODate };
export type YearDraft = { label: string; startsOn: ISODate; endsOn: ISODate; terms: TermDraft[] };

export function typicalEnglishYear(startYear: number): YearDraft {
  const y = startYear;
  const ht = (name: string, startsOn: ISODate, weeks: number): TermDraft => ({ name, kind: "half_term", startsOn, endsOn: addDays(startsOn, weeks * 7 - 3) });
  const hol = (name: string, startsOn: ISODate, endsOn: ISODate): TermDraft => ({ name, kind: "holiday", startsOn, endsOn });

  const a1 = nextWeekday(`${y}-09-01`, 1);
  const a1Half = addDays(a1, 7 * 7);
  const a2 = addDays(a1Half, 7);
  const xmasFri = addDays(nextWeekday(`${y}-12-16`, 5), 0);
  const s1 = nextWeekday(`${y + 1}-01-03`, 1);
  const s1Half = addDays(s1, 6 * 7);
  const s2 = addDays(s1Half, 7);
  const easter = easterSunday(y + 1);
  const easterBreak = easter <= `${y + 1}-04-01` ? addDays(easter, 1) : addDays(easter, -6);
  const su1 = addDays(easterBreak, 14);
  const mayHalf = addDays(nextWeekday(`${y + 1}-05-25`, 1), 0);
  const su2 = addDays(mayHalf, 7);
  const summerEnd = nextWeekday(`${y + 1}-07-18`, 5);

  return {
    label: `${y}-${String(y + 1).slice(2)}`,
    startsOn: a1,
    endsOn: summerEnd,
    terms: [
      { name: "Autumn 1", kind: "half_term", startsOn: a1, endsOn: addDays(a1Half, -3) },
      hol("October half-term", a1Half, addDays(a1Half, 4)),
      { name: "Autumn 2", kind: "half_term", startsOn: a2, endsOn: xmasFri },
      hol("Christmas holidays", addDays(xmasFri, 3), addDays(s1, -3)),
      ht("Spring 1", s1, 6),
      hol("February half-term", s1Half, addDays(s1Half, 4)),
      { name: "Spring 2", kind: "half_term", startsOn: s2, endsOn: addDays(easterBreak, -3) },
      hol("Easter holidays", easterBreak, addDays(easterBreak, 11)),
      { name: "Summer 1", kind: "half_term", startsOn: su1, endsOn: addDays(mayHalf, -3) },
      hol("May half-term", mayHalf, addDays(mayHalf, 4)),
      { name: "Summer 2", kind: "half_term", startsOn: su2, endsOn: summerEnd },
    ],
  };
}

export function openOn(date: ISODate, years: { startsOn: ISODate; endsOn: ISODate; terms: { kind: string; startsOn: ISODate; endsOn: ISODate }[] }[]): boolean {
  if (years.length === 0) return true;
  const year = years.find((y) => date >= y.startsOn && date <= y.endsOn);
  if (!year) return false;
  if (year.terms.some((t) => t.kind === "holiday" && date >= t.startsOn && date <= t.endsOn)) return false;
  const teaching = year.terms.filter((t) => t.kind !== "holiday");
  return teaching.length === 0 || teaching.some((t) => date >= t.startsOn && date <= t.endsOn);
}

export function termOn(date: ISODate, years: { terms: { name: string; kind: string; startsOn: ISODate; endsOn: ISODate }[] }[]) {
  for (const y of years) for (const t of y.terms) if (date >= t.startsOn && date <= t.endsOn) return t;
  return null;
}
