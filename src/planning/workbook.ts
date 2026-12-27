import { KEY_STAGE_NAME, TIERS } from "@/activities/requirements";
import { TYPE_BLURB } from "@/activities/builder";
import type { ActivityType, Lesson, YearPack } from "@/activities/schema";
import { SUBJECT_IDS, subjectName } from "@/activities/subjects";
import { requirementsFor } from "@/official";
import { colName, writeWorkbook, type Cell, type Look, type Sheet } from "@/office/xlsx";
import { addDays } from "@/plan/dates";
import { EXAMPLE, HOW_TO_FILL, cellFromActivity, typeLabel } from "./cells";
import type { PackData, PackSlot, Written } from "./data";
import { DAY_NAMES, slotTitle } from "./names";
import { exampleUnits } from "./examples";
import { kitFor } from "./kit";
import { childQuestions } from "./questions";
import { monthName, shortDay, yearName } from "./year";

const TYPES = Object.keys(TYPE_BLURB) as ActivityType[];
const ACTIVITIES = 5;

const as = (look: Look) => (v: string | number): Cell => ({ v, look });
const title = as("title");
const sub = as("sub");
const head = as("head");
const given = as("given");
const fill = as("fill");
const off = as("off");
const centre = as("centre");
const strong = as("strong");
const done = as("done");

export const LESSON_HEADERS = [
  "Subject",
  "Day",
  "Lesson title",
  "Unit",
  "Half-term",
  "Status",
  "Aim",
  "Curriculum codes",
  "Minutes",
  "Things needed",
  "Warm-up",
  "Teaching notes",
  ...Array.from({ length: ACTIVITIES }, (_, i) => [`Activity ${i + 1}`, `Activity ${i + 1} title`, `Activity ${i + 1} instructions`, `Activity ${i + 1} content`]).flat(),
];
const LESSON_WIDTHS = [12, 12, 30, 24, 13, 13, 34, 20, 9, 26, 28, 44, ...Array.from({ length: ACTIVITIES }, () => [16, 22, 28, 40]).flat()];

type LessonText = Pick<Written, "title" | "aim" | "needs" | "warmUp" | "notes" | "codes" | "activities">;

const lessonTail = (l: LessonText, minutes: number | null) => [
  l.aim,
  l.codes.join(", "),
  minutes ?? "",
  l.needs,
  l.warmUp,
  l.notes.join("\n"),
  ...Array.from({ length: ACTIVITIES }, (_, i) => {
    const a = l.activities[i];
    return a ? [typeLabel(a.type), a.title, a.prompt ?? "", cellFromActivity(a)] : ["", "", "", ""];
  }).flat(),
];

const fromLesson = (l: Lesson): LessonText => ({ title: l.title, aim: l.aim ?? "", needs: l.needs ?? "", warmUp: l.warmUp ?? "", notes: l.teacherNotes, codes: l.objectives, activities: l.activities });

export function exampleRows(d: PackData): (string | number)[][] {
  return exampleUnits(d.keyStage).flatMap((u) => u.lessons.map((l) => [subjectName(u.subject), "", l.title, u.title, "", "Example", ...lessonTail(fromLesson(l), l.minutes ?? null)]));
}

export function lessonRows(d: PackData): (string | number)[][] {
  return d.spaces.map((s) =>
    s.written
      ? [subjectName(s.subject), shortDay(s.date), s.written.title, s.written.unit, s.term, s.written.done ? "Taught" : "Already planned", ...lessonTail(s.written, s.minutes)]
      : [subjectName(s.subject), shortDay(s.date), "", "", s.term, "To write", "", "", s.minutes ?? "", ...Array.from({ length: LESSON_HEADERS.length - 9 }, () => "")],
  );
}

const GIVEN_COLUMNS = new Set([0, 1, 4, 5]);

function lessonsSheet(name: string, intro: string, rows: (string | number)[][], colour: string): Sheet {
  const heights: Record<number, number> = { 0: 30, 1: 34, 2: 32 };
  rows.forEach((r, i) => {
    if (r[2] !== "") heights[i + 3] = Math.min(220, Math.max(30, ...[11, 15, 19, 23, 27, 31].map((c) => 15.5 * String(r[c] ?? "").split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 44)), 0))));
  });
  return {
    name,
    colour,
    widths: LESSON_WIDTHS,
    heights,
    merges: ["A1:G1", "A2:L2"],
    freeze: { rows: 3, cols: 3 },
    filter: { row: 3, cols: LESSON_HEADERS.length },
    rows: [
      [title(name)],
      [sub(intro)],
      LESSON_HEADERS.map(head),
      ...rows.map((r) => r.map((v, c): Cell => (r[5] === "To write" ? (GIVEN_COLUMNS.has(c) ? given(v) : fill(v)) : done(v)))),
    ],
    choices:
      name === "Lessons"
        ? [
            { range: "A4:A3000", list: `Lists!$A$1:$A$${SUBJECT_IDS.length}` },
            { range: "E4:E3000", list: "Lists!$B$1:$B$20" },
            { range: Array.from({ length: ACTIVITIES }, (_, i) => `${colName(12 + i * 4)}4:${colName(12 + i * 4)}3000`).join(" "), list: `Lists!$C$1:$C$${TYPES.length}` },
          ]
        : [],
  };
}

export function lessonsWorkbook(pack: YearPack): Sheet {
  const rows = pack.units.flatMap((u) => u.lessons.map((l) => [subjectName(u.subject), u.startsOn ?? "", l.title, u.title, "", "", ...lessonTail(fromLesson(l), l.minutes ?? null)]));
  const sheet = lessonsSheet("Lessons", "One row is one lesson, in teaching order. The start date is when its unit begins.", rows, "E57B9A");
  sheet.rows[2] = LESSON_HEADERS.map((h) => head(h === "Day" ? "Start date" : h));
  sheet.choices = [];
  return sheet;
}

function startSheet(d: PackData, heading: string): Sheet {
  const line = (n: string, text: string): Cell[] => [centre(n), given(text)];
  return {
    name: "Start here",
    colour: "2F5D50",
    widths: [16, 110],
    heights: { 0: 34 },
    rows: [
      [title(heading)],
      [null, sub(`${yearName(d.region, d.yearNumber)}, ${KEY_STAGE_NAME[d.keyStage]}. School year ${d.year.label}. This workbook covers ${d.period.name}: ${shortDay(d.period.from)} to ${shortDay(d.period.to)}.`)],
      [],
      [head("Colour"), head("What it means")],
      [fill("Cream"), given("For you to fill in.")],
      [given("Pale green"), given("Already filled in for you.")],
      [off("Grey"), given("Holidays and days off.")],
      [],
      [head("Step"), head("What to do")],
      line("1", "About your child: answer what you can. It takes ten minutes and makes every other sheet easier."),
      line("2", "Calendar and Timetable: check they look right. Change the timetable here if you like."),
      line("3", "Curriculum: filter by subject and read this year's goals. It's a menu to choose from. Nobody has to cover all of it."),
      line("4", "Year plan: write one topic in each box. Topics are enough at this point."),
      line("5", "Month plan: note trips, books and things to buy."),
      line("6", "Week plan: split each topic across its weeks. Do one half-term at a time."),
      line("7", "Lessons: write the lessons. There's a row for every lesson space, so you never have to count. Start with the first two weeks."),
      line("8", "In the app, open Plan, then Planning pack, choose this workbook and press Load. The lessons go into the calendar in order."),
      [],
      [head("Good to know"), head("")],
      [strong("Loading twice"), given("Fill in a bit, load it, fill in more and load the same workbook again. Lessons already in the app are left alone.")],
      [strong("What gets loaded"), given("Lessons, and topic names from the Year plan. The Timetable is loaded if there isn't one in the app yet, or if you tick the box. The other sheets are for you.")],
      [strong("New lines"), given("Alt and Enter starts a new line inside a box (Ctrl and Enter in LibreOffice, Option and Return on a Mac).")],
      [strong("Codes"), given("A curriculum code, such as MA-Y1-09, links a lesson to a goal. Add it and the app shows what's been covered. You can leave codes out.")],
      [strong("Help"), given("Look at Example lessons for complete ones to copy from, and Activity types for how to write each kind of activity.")],
    ],
  };
}

export function weekGrid(slots: PackSlot[]): { times: string[]; days: number[]; at: (day: number, time: string) => PackSlot | undefined } {
  const days = [1, 2, 3, 4, 5, 6, 7].filter((d) => d <= 5 || slots.some((s) => s.weekday === d));
  return { times: [...new Set(slots.map((s) => s.at))].sort(), days, at: (day, time) => slots.find((s) => s.weekday === day && s.at === time) };
}


export function buildWorkbook(d: PackData, heading: string): Uint8Array {
  const teaching = d.year.terms.filter((t) => t.kind !== "holiday");
  const need = requirementsFor(d.region, d.keyStage, d.yearNumber);
  const planned = d.subjects.filter((s) => s.perWeek > 0 || s.tier !== "optional");
  const weeks = d.weeks.filter((w) => w.open.length && w.open.some((x) => x >= d.period.from && x <= d.period.to));

  const about: Sheet = {
    name: "About your child",
    colour: "E0A050",
    widths: [20, 46, 50, 70],
    heights: { 0: 30, 1: 20 },
    merges: ["A1:D1", "A2:D2"],
    rows: [
      [title("About your child")],
      [sub("Whoever plans the lessons needs this, even if that's you. Leave out surnames, addresses and dates of birth.")],
      ["Topic", "Question", "Help", "Your answer"].map(head),
      ...[
        ["The basics", "What year are they in, and how old are they?", "", `${yearName(d.region, d.yearNumber)}, usually age ${d.yearNumber + 4} to ${d.yearNumber + 5}`],
        ...childQuestions(d.keyStage).map((q) => [q.topic, q.question, q.help, ""]),
      ].map((r): Cell[] => [given(r[0]), given(r[1]), given(r[2]), fill(r[3])]),
    ],
  };

  const rules: Sheet = {
    name: "The rules",
    colour: "E0A050",
    widths: [34, 90, 18, 60],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:D1", "A2:D2"],
    rows: [
      [title("The rules, and what schools do")],
      [sub("From government sources, with the date each one was checked. Rules change, so follow the link before relying on one. This isn't legal advice.")],
      ["Rule", "What it means", "Is it the law?", "Where it's from"].map(head),
      ...[...need.legal, ...need.stage].map((r): Cell[] => {
        const src = need.sources.find((s) => s.id === r.source);
        return [strong(r.title), given(r.text), given(r.must ? "Yes" : "For information"), given(src ? `${src.publisher}: ${src.title}\n${src.url}\nChecked ${src.checkedOn}` : "")];
      }),
    ],
  };

  const calendar: Sheet = {
    name: "Calendar",
    colour: "5B9BD8",
    widths: [8, 14, 20, 9, 9, 9, 9, 9, 10, 10, 46],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:K1", "A2:K2"],
    freeze: { rows: 3, cols: 0 },
    rows: [
      [title(`Calendar ${d.year.label}`)],
      [sub(`${d.year.typical ? "These are typical English term dates, because the app has no term dates yet. Check them against your council's. " : ""}Home educators choose their own days and holidays. To change dates, use Year and terms in the app.`)],
      ["Week", "Monday", "Half-term", "Mon", "Tue", "Wed", "Thu", "Fri", "Days", "Lessons", "Trips, birthdays, appointments"].map(head),
      ...d.weeks.map((w): Cell[] => {
        const lessons = w.open.reduce((n, day) => n + d.slots.filter((s) => s.kind === "lesson" && s.subject && s.weekday === dayNumber(day)).length, 0);
        const c = w.open.length ? given : off;
        return [
          (w.open.length ? centre : off)(w.n || ""),
          c(shortDay(w.monday)),
          c(w.term || w.holiday || "Closed"),
          ...[0, 1, 2, 3, 4].map((i) => {
            const day = addDays(w.monday, i);
            return w.open.includes(day) ? centre(Number(day.slice(8))) : off(w.off.includes(day) ? "off" : "");
          }),
          (w.open.length ? centre : off)(w.open.length || ""),
          (w.open.length ? centre : off)(lessons || ""),
          w.open.length ? fill("") : off(""),
        ];
      }),
    ],
  };

  const grid = weekGrid(d.slots);
  const timetable: Sheet = {
    name: "Timetable",
    colour: "5B9BD8",
    widths: [14, 10, 10, 30, 4, 10, ...grid.days.map(() => 20)],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:H1", "A2:K2"],
    freeze: { rows: 3, cols: 0 },
    rows: [
      [title("Weekly timetable")],
      [sub(`${d.slotsSuggested ? "The app has no timetable yet, so this is a suggested week. It's loaded with your lessons. " : ""}Change the list on the left; the week on the right is a picture of it as it was when you downloaded this.`)],
      [...["Day", "Starts", "Minutes", "What"].map(head), null, head("Time"), ...grid.days.map((x) => head(DAY_NAMES[x - 1]))],
      ...Array.from({ length: Math.max(d.slots.length + 15, grid.times.length) }, (_, i): Cell[] => {
        const s = d.slots[i];
        const time = grid.times[i];
        return [
          ...(s ? [fill(DAY_NAMES[s.weekday - 1]), fill(s.at), fill(s.minutes), fill(slotTitle(s))] : [fill(""), fill(""), fill(""), fill("")]),
          null,
          ...(time ? [strong(time), ...grid.days.map((x) => ((g) => (g ? (g.kind === "lesson" ? given : off)(`${slotTitle(g)}\n${g.minutes} min`) : null))(grid.at(x, time)))] : []),
        ];
      }),
    ],
  };

  const subjects: Sheet = {
    name: "Subjects",
    colour: "5B9BD8",
    widths: [24, 16, 60, 12, 14, 16, 16],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:G1", "A2:G2"],
    rows: [
      [title("Subjects and how many lessons there's room for")],
      [sub("No subject is a legal requirement in home education. This compares your week with what schools teach at this stage.")],
      ["Subject", "How important", "In school", "A week", "Minutes a week", "In the whole year", "In this pack"].map(head),
      ...d.subjects.map((s): Cell[] => [
        strong(subjectName(s.id)),
        given(TIERS.find((t) => t.id === s.tier)!.name),
        given(s.inSchool),
        centre(s.perWeek),
        centre(s.minutes),
        centre(teaching.reduce((n, t) => n + (d.yearCounts.get(`${s.id}|${t.name}`) ?? 0), 0)),
        centre(d.spaces.filter((x) => x.subject === s.id).length),
      ]),
    ],
  };

  const goals: Sheet = {
    name: "Curriculum",
    colour: "5FAE7A",
    widths: [18, 18, 18, 30, 80, 12, 14, 24],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:H1", "A2:H2"],
    freeze: { rows: 3, cols: 0 },
    filter: { row: 3, cols: 8 },
    choices: [{ range: "H4:H3000", list: "Lists!$B$1:$B$20" }],
    rows: [
      [title(d.curriculum ? `Curriculum: ${d.curriculum.name}` : "Curriculum")],
      [sub(`Use the arrows in the headings to show one subject, or only this year's goals.${d.curriculum?.licence ? ` Source: ${d.curriculum.source} ${d.curriculum.licence}` : ""}`)],
      ["Code", "Subject", "Stage", "Area", "What they learn", "This year", "In the app", "When you'll teach it"].map(head),
      ...[...d.goals]
        .sort((a, b) => Number(b.thisYear) - Number(a.thisYear) || SUBJECT_IDS.indexOf(a.subject as never) - SUBJECT_IDS.indexOf(b.subject as never))
        .map((g): Cell[] => [given(g.code), given(subjectName(g.subject)), given(g.stage), given(g.strand), given(g.text), given(g.thisYear ? "Yes" : ""), (g.status ? done : given)(g.status), fill("")]),
    ],
  };

  const unitsIn = (subject: string, term: string) => [...new Set(d.spaces.filter((s) => s.subject === subject && s.term === term && s.written?.unit).map((s) => s.written!.unit))].join("\n");
  const yearPlan: Sheet = {
    name: "Year plan",
    colour: "9A74D6",
    widths: [22, 14, ...teaching.map(() => 26)],
    heights: { 0: 30, 1: 34 },
    merges: [`A1:${colName(teaching.length + 1)}1`, `A2:${colName(teaching.length + 1)}2`],
    freeze: { rows: 3, cols: 2 },
    rows: [
      [title("Year plan")],
      [sub("Write one topic in each cream box, for example \"Adding to 20\" or \"The Romans\". Lessons with no unit name use the topic from here.")],
      [head("Subject"), head(""), ...teaching.map((t) => head(`${t.name}\n${shortDay(t.startsOn)} to ${shortDay(t.endsOn)}`))],
      ...planned.flatMap((s): Cell[][] => [
        [strong(subjectName(s.id)), given("Topic"), ...teaching.map((t) => fill(unitsIn(s.id, t.name)))],
        [null, sub("Lessons"), ...teaching.map((t) => sub(`${d.yearCounts.get(`${s.id}|${t.name}`) ?? 0} lessons`))],
      ]),
    ],
  };
  yearPlan.heights![2] = 48;
  planned.forEach((_, i) => (yearPlan.heights![3 + i * 2] = 46));

  const months = [...new Set(weeks.flatMap((w) => w.open.map((x) => x.slice(0, 7))))];
  const monthPlan: Sheet = {
    name: "Month plan",
    colour: "9A74D6",
    widths: [18, 12, 30, 30, 30, 30, 30, 34],
    heights: { 0: 30, 1: 20, ...Object.fromEntries(months.map((_, i) => [i + 3, 90])) },
    merges: ["A1:H1", "A2:H2"],
    freeze: { rows: 3, cols: 1 },
    rows: [
      [title("Month plan")],
      [sub("A few words in each box. Look at it at the start of the month and again at the end.")],
      ["Month", "Teaching days", "Main focus", "Trips and visits", "Books to read together", "Things to buy or borrow", "What I'll check they've learned", "How it went"].map(head),
      ...months.map((m): Cell[] => [strong(monthName(`${m}-01`)), centre(weeks.flatMap((w) => w.open).filter((x) => x.startsWith(m) && x >= d.period.from && x <= d.period.to).length), ...Array.from({ length: 6 }, () => fill(""))]),
    ],
  };

  const taught = d.subjects.filter((s) => s.perWeek > 0);
  const weekPlan: Sheet = {
    name: "Week plan",
    colour: "9A74D6",
    widths: [8, 14, 14, 8, ...taught.map(() => 24), 34],
    heights: { 0: 30, 1: 20, 2: 34, ...Object.fromEntries(weeks.map((_, i) => [i + 3, 62])) },
    merges: ["A1:H1", "A2:H2"],
    freeze: { rows: 3, cols: 4 },
    rows: [
      [title("Week plan")],
      [sub("What each subject covers each week. Under each subject is how many lessons it has in a full week.")],
      [head("Week"), head("Starts"), head("Half-term"), head("Days"), ...taught.map((s) => head(`${subjectName(s.id)}\n${s.perWeek} a week`)), head("Notes")],
      ...weeks.map((w): Cell[] => [
        centre(w.n),
        given(shortDay(w.monday)),
        given(w.term),
        centre(w.open.length),
        ...taught.map((s) => fill([...new Set(d.spaces.filter((x) => x.subject === s.id && w.open.includes(x.date) && x.written).map((x) => x.written!.unit || x.written!.title))].join("\n"))),
        fill(""),
      ]),
    ],
  };

  const lessons = lessonsSheet("Lessons", "One row for each lesson space, a subject at a time. A title is enough to start with; add the rest when you can. Leave rows you don't need empty.", lessonRows(d), "E57B9A");
  const examples = lessonsSheet("Example lessons", "Complete lessons to learn from. Copy any row into the Lessons sheet and change it to suit. Nothing on this sheet is loaded.", exampleRows(d), "E57B9A");

  const types: Sheet = {
    name: "Activity types",
    colour: "E57B9A",
    widths: [22, 44, 64, 50],
    heights: { 0: 30, 1: 34 },
    merges: ["A1:D1", "A2:D2"],
    rows: [
      [title("Activity types")],
      [sub("Choose one in an Activity column, then write the content as shown. Three or four activities make a good lesson: show it, do it together, do it alone, talk about it.")],
      ["Type", "What it does", "How to write the content", "Example"].map(head),
      ...TYPES.map((t): Cell[] => [strong(typeLabel(t)), given(TYPE_BLURB[t]), given(HOW_TO_FILL[t]), given(EXAMPLE[t])]),
    ],
  };

  const kit: Sheet = {
    name: "Things to get",
    colour: "E0A050",
    widths: [18, 34, 50, 50, 14, 12],
    heights: { 0: 30, 1: 20 },
    merges: ["A1:F1", "A2:F2"],
    freeze: { rows: 3, cols: 0 },
    filter: { row: 3, cols: 6 },
    rows: [
      [title("Things to get")],
      [sub("What you'll need to provide this year. Most of it is already at home, or free to borrow.")],
      ["For", "What", "Why", "Free or cheap ways", "How needed", "Got it?"].map(head),
      ...kitFor(d.keyStage).map((k): Cell[] => [given(k.subject === "general" ? "Everything" : subjectName(k.subject)), strong(k.item), given(k.why), given(k.cheaper), given(k.need), fill("")]),
    ],
  };

  const all = [{ name: d.year.label, kind: "", startsOn: d.year.startsOn, endsOn: d.year.endsOn }, ...d.year.terms];
  const lists: Sheet = {
    name: "Lists",
    hidden: true,
    widths: [20, 20, 20, 10, 20, 12, 12, 12],
    rows: Array.from({ length: Math.max(SUBJECT_IDS.length, all.length, TYPES.length) }, (_, i): Cell[] => [
      SUBJECT_IDS[i] ? subjectName(SUBJECT_IDS[i]) : null,
      teaching[i]?.name ?? null,
      TYPES[i] ? typeLabel(TYPES[i]) : null,
      i === 0 ? "Year" : null,
      ...(all[i] ? [all[i].name, all[i].kind, all[i].startsOn, all[i].endsOn] : []),
    ]),
  };

  return writeWorkbook([startSheet(d, heading), about, calendar, timetable, subjects, goals, yearPlan, monthPlan, weekPlan, lessons, examples, types, kit, rules, lists]);
}

const dayNumber = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
