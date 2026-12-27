import { subjectName } from "@/activities/subjects";
import type { YearPack } from "@/activities/schema";
import { writeWorkbook, type Cell } from "@/office/xlsx";
import { lessonsWorkbook } from "@/planning/workbook";
import { slotTitle, DAY_NAMES } from "@/planning/names";

export function planWorkbook(pack: YearPack): Uint8Array {
  const head = (v: string): Cell => ({ v, look: "head" });
  const given = (v: string | number): Cell => ({ v, look: "given" });
  const slots = (pack.timetable?.slots ?? []).flatMap((s) => s.days.map((d) => ({ ...s, day: d }))).sort((a, b) => a.day - b.day || a.startsAt.localeCompare(b.startsAt));
  return writeWorkbook([
    {
      name: "Start here",
      widths: [18, 100],
      colour: "2F5D50",
      heights: { 0: 34 },
      rows: [
        [{ v: pack.title, look: "title" }],
        [],
        [head(""), head("")],
        [given("What it is"), given(`${pack.units.reduce((n, u) => n + u.lessons.length, 0)} lessons in ${pack.units.length} units, to teach over 36 weeks.`)],
        [given("To change it"), given("Edit anything on the Lessons sheet, delete rows you don't want, or add your own.")],
        [given("To load it"), given("In the app, open Plan, then Import, choose this file and press Load lessons.")],
      ],
    },
    { name: "Subjects", widths: [24, 14, 60], colour: "5B9BD8", rows: [["Subject", "Lessons", "Units"].map(head), ...[...new Set(pack.units.map((u) => u.subject))].map((s): Cell[] => { const mine = pack.units.filter((u) => u.subject === s); return [given(subjectName(s)), given(mine.reduce((n, u) => n + u.lessons.length, 0)), given(mine.map((u) => u.title).join("\n"))]; })] },
    { name: "Timetable", widths: [14, 10, 10, 30], colour: "5B9BD8", rows: [["Day", "Starts", "Minutes", "What"].map(head), ...slots.map((s): Cell[] => [given(DAY_NAMES[s.day - 1]), given(s.startsAt), given(s.minutes), given(slotTitle(s))])] },
    lessonsWorkbook(pack),
    { name: "Lists", hidden: true, widths: [20], rows: [["Timetable goes with these lessons"]] },
  ]);
}
