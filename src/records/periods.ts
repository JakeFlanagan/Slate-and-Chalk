import { addDays, mondayOf, type ISODate, isISODate } from "@/plan/dates";
import type { ReportKind } from "./report";

type Years = { label: string; terms: { id: string; name: string; kind: string; startsOn: ISODate; endsOn: ISODate }[] }[];

export function halfTerms(years: Years) {
  return years.flatMap((y) =>
    y.terms.filter((t) => t.kind !== "holiday").map((t) => ({ id: t.id, title: `${y.label} ${t.name}`, from: t.startsOn, to: t.endsOn })),
  );
}

export function reportPeriod(kind: ReportKind, wanted: unknown, today: ISODate, years: Years) {
  if (kind === "week") {
    const from = mondayOf(isISODate(wanted) ? wanted : today);
    return { from, to: addDays(from, 6), title: `Week commencing ${from}` };
  }
  const list = halfTerms(years);
  const pick =
    list.find((t) => t.from === wanted || t.id === wanted) ??
    list.find((t) => t.from <= today && today <= t.to) ??
    [...list].reverse().find((t) => t.to < today) ??
    list[0];
  return pick ?? null;
}
