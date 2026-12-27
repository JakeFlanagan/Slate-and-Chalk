import { strToU8, zipSync } from "fflate";
import { KEY_STAGE_NAME, LEGAL_NOTE, TIERS } from "@/activities/requirements";
import { TYPE_BLURB } from "@/activities/builder";
import type { ActivityType } from "@/activities/schema";
import { SUBJECT_IDS, subjectName } from "@/activities/subjects";
import { requirementsFor } from "@/official";
import { bullets, h1, h2, h3, note, p, page, steps, table, type Block } from "@/office/blocks";
import { writeDocument } from "@/office/docx";
import { writeText } from "@/office/text";
import { regionName } from "@/lib/regions";
import { EXAMPLE, HOW_TO_FILL, typeLabel } from "./cells";
import type { PackData } from "./data";
import { exampleUnits } from "./examples";
import { lessonChecklist, teachingGuide } from "./guide";
import { kitFor } from "./kit";
import { DAY_NAMES, slotTitle } from "./names";
import { blankPlanners } from "./planners";
import { childQuestions } from "./questions";
import { LESSON_HEADERS, buildWorkbook, exampleRows, lessonRows, weekGrid } from "./workbook";
import { shortDay, yearName } from "./year";

const TYPES = Object.keys(TYPE_BLURB) as ActivityType[];

function csv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(",")).join("\r\n");
}

const goalSubjects = (d: PackData) => SUBJECT_IDS.filter((s) => d.goals.some((g) => g.thisYear && g.subject === s));

function glance(d: PackData): Block[] {
  const weeks = d.weeks.filter((w) => w.open.length);
  return [
    table(
      ["", ""],
      [
        ["Year", `${yearName(d.region, d.yearNumber)}, ${KEY_STAGE_NAME[d.keyStage]}, usually age ${d.yearNumber + 4} to ${d.yearNumber + 5}`],
        ["Where", regionName(d.region)],
        ["School year", `${d.year.label}: ${shortDay(d.year.startsOn)} to ${shortDay(d.year.endsOn)}, ${weeks.length} teaching weeks`],
        ["This pack covers", `${d.period.name}: ${shortDay(d.period.from)} to ${shortDay(d.period.to)}`],
        ["Lessons to fill", `${d.spaces.filter((s) => !s.written).length} spaces (${d.spaces.filter((s) => s.written).length} already have a lesson)`],
        ["Curriculum", d.curriculum ? d.curriculum.name : "None chosen"],
      ],
      [1, 3],
    ),
  ];
}

function calendarBlocks(d: PackData): Block[] {
  return [
    h2("Terms and holidays"),
    ...(d.year.typical ? [note("The app has no term dates yet, so these are typical English ones. Check them against your council's website.")] : []),
    table(
      ["", "From", "To", "Teaching days"],
      d.year.terms.map((t) => [t.name, shortDay(t.startsOn), shortDay(t.endsOn), t.kind === "holiday" ? "Holiday" : String(d.weeks.flatMap((w) => w.open).filter((x) => x >= t.startsOn && x <= t.endsOn).length)]),
      [3, 2, 2, 2],
    ),
    h2("The week"),
    ...(d.slotsSuggested ? [p("The app has no timetable yet, so this is a suggested week. Change it to suit you.")] : []),
    ((g) =>
      table(
        ["", ...g.days.map((x) => DAY_NAMES[x - 1])],
        g.times.map((t) => [t, ...g.days.map((x) => ((s) => (s ? `${slotTitle(s)} (${s.minutes})` : ""))(g.at(x, t)))]),
        [1, ...g.days.map(() => 2)],
      ))(weekGrid(d.slots)),
    p("The number in brackets is minutes."),
    h2("How many lessons to write"),
    table(
      ["Subject", "A week", ...d.year.terms.filter((t) => t.kind !== "holiday").map((t) => t.name)],
      d.subjects.filter((s) => s.perWeek > 0).map((s) => [subjectName(s.id), String(s.perWeek), ...d.year.terms.filter((t) => t.kind !== "holiday").map((t) => String(d.yearCounts.get(`${s.id}|${t.name}`) ?? 0))]),
      [3, 1.5, ...d.year.terms.filter((t) => t.kind !== "holiday").map(() => 1.5)],
    ),
  ];
}

function curriculumBlocks(d: PackData): Block[] {
  if (!d.curriculum) return [];
  return [
    h1("What they could learn this year"),
    p(`From ${d.curriculum.name}. Home educators don't have to follow it, and nobody has to cover it all. Use it as a menu. The code links a lesson to the goal in the app.`),
    ...goalSubjects(d).flatMap((s) => [
      h2(subjectName(s)),
      table(["Code", "Goal", "In the app"], d.goals.filter((g) => g.thisYear && g.subject === s).map((g) => [g.code, g.text, g.status]), [2, 7, 1.4]),
    ]),
    ...(d.curriculum.licence ? [p(`${d.curriculum.source} ${d.curriculum.licence}`.trim())] : []),
  ];
}

function rulesBlocks(d: PackData): Block[] {
  const r = requirementsFor(d.region, d.keyStage, d.yearNumber);
  const line = (x: (typeof r.legal)[number]): Block[] => {
    const src = r.sources.find((s) => s.id === x.source);
    return [h3(x.title), p(x.text), ...(src ? [p(`Source: ${src.title}, ${src.url} (checked ${src.checkedOn})`)] : [])];
  };
  return [
    h1("The rules"),
    note("From government sources. Rules change, so follow the link before relying on one. This isn't legal advice."),
    ...r.legal.flatMap(line),
    h2("What schools do at this stage"),
    p("None of this binds you. It's a useful yardstick, and councils often have it in mind."),
    ...r.stage.flatMap(line),
  ];
}

function helperBlocks(d: PackData): Block[] {
  const first = d.year.terms.find((t) => t.kind !== "holiday" && t.endsOn >= d.period.from)?.name ?? d.period.name;
  return [
    h1("If someone else is planning the lessons"),
    p("A tutor, a relative or a planning tool can fill in the workbook for you. Give them the whole folder, with About your child filled in. Ask for one half-term at a time, read every lesson yourself before you teach it, and check the answers."),
    h3("What to ask for"),
    note(
      `Please write the lessons for ${first} using this planning pack. Read About your child first. Follow the calendar, the timetable and the number of lessons in each subject. Choose goals marked as this year's that aren't already taught, and put their codes on each lesson. Group lessons into units that build on each other, with a short recap at the start of each lesson and a check at the end of each unit. Use things a family has at home. Give me teaching notes that say what to say, what to watch for, and how to make it easier or harder. Fill in the Lessons sheet exactly as the examples show, keep the column headings, and leave rows that say Already planned or Taught as they are. Send back the workbook, or a CSV file with the same column headings.`,
    ),
  ];
}

function formatBlocks(d: PackData): Block[] {
  return [
    h1("How to write lessons so they load"),
    p("One row is one lesson. Rows are taught in order, and each goes into that subject's next space in the timetable. A lesson needs a subject and a title. Everything else is optional."),
    table(
      ["Column", "What goes in it"],
      [
        ["Subject", SUBJECT_IDS.map(subjectName).join(", ")],
        ["Day", "When the space falls. For information only; it isn't loaded."],
        ["Lesson title", "Up to 120 characters."],
        ["Unit", "Lessons with the same unit name, subject and half-term belong together. Leave empty to use the topic from the Year plan."],
        ["Half-term", d.year.terms.filter((t) => t.kind !== "holiday").map((t) => t.name).join(", ")],
        ["Status", "Rows that say Already planned or Taught are skipped."],
        ["Aim", "What they'll be able to do by the end."],
        ["Curriculum codes", "Codes from the curriculum list, with commas between."],
        ["Minutes", "A whole number."],
        ["Things needed, Warm-up", "Plain text."],
        ["Teaching notes", "One note on each line."],
        ["Activity 1 to 5", "The type of activity, from the list below. Each has three more columns: title, instructions for the child, and content."],
      ],
      [2, 6],
    ),
    h2("Activity types"),
    table(["Type", "What it does", "Content", "Example"], TYPES.map((t) => [typeLabel(t), TYPE_BLURB[t], HOW_TO_FILL[t], EXAMPLE[t]]), [2, 4, 5, 4]),
  ];
}

export function packTitle(d: PackData): string {
  return `Planning pack${d.name ? ` for ${d.name}` : ""}: ${yearName(d.region, d.yearNumber)}, ${d.year.label}`;
}

export function buildPack(d: PackData): Uint8Array {
  const title = packTitle(d);
  const inside: Block[] = [
    h1("What's in this pack"),
    bullets(
      "1 Planning guide: this document. How to plan a year, a month, a week and a lesson, with your dates, the curriculum and the rules.",
      "2 Planning workbook: a spreadsheet to fill in. The app reads it back in.",
      "3 Blank planners: pages to print and write on, if you like paper.",
      "For a helper: the same information as plain text and a simple spreadsheet, for anyone planning with you.",
    ),
    h2("The quick way"),
    steps(
      "Open the workbook and answer the questions on About your child.",
      "On Year plan, write one topic in each box for the coming half-term. Leave the rest of the year for later.",
      "On Lessons, give the first two weeks a title and an aim each. Copy an example if you're stuck.",
      "In the app, open Plan, then Planning pack, choose the workbook and press Load.",
      "Teach for a week. Then plan the next one, now that you know what works.",
    ),
  ];
  const guide: Block[] = [
    ...glance(d),
    ...inside,
    page,
    ...teachingGuide(d.keyStage),
    h1("Is this a good lesson?"),
    bullets(...lessonChecklist(d.keyStage)),
    page,
    h1("Your year"),
    ...calendarBlocks(d),
    page,
    h1("Subjects"),
    p(LEGAL_NOTE),
    table(["Subject", "How important", "In school"], d.subjects.map((s) => [subjectName(s.id), TIERS.find((t) => t.id === s.tier)!.name, s.inSchool]), [2, 1.4, 4]),
    ...helperBlocks(d),
    page,
    ...rulesBlocks(d),
    page,
    ...curriculumBlocks(d),
  ];
  const kit = kitFor(d.keyStage);
  const text: Block[] = [
    p("This has everything in the planning pack in one plain file, for anyone helping to plan the lessons."),
    ...glance(d),
    ...helperBlocks(d),
    h1("About the child"),
    ...childQuestions(d.keyStage).map((q) => p(`${q.topic}. ${q.question}\nAnswer: `)),
    h1("The year"),
    ...calendarBlocks(d),
    h2("Week by week"),
    table(
      ["Week", "Starts", "Half-term", "Teaching days"],
      d.weeks.map((w) => [w.n ? String(w.n) : "", shortDay(w.monday), w.term || w.holiday || "Closed", w.open.map((x) => shortDay(x)).join(", ")]),
    ),
    ...formatBlocks(d),
    h1("Example lessons"),
    ...exampleUnits(d.keyStage).flatMap((u) => [h2(`${subjectName(u.subject)}: ${u.title}`), ...(u.description ? [p(u.description)] : [])]),
    table(LESSON_HEADERS, exampleRows(d).map((r) => r.map(String))),
    ...teachingGuide(d.keyStage),
    h1("Is this a good lesson?"),
    bullets(...lessonChecklist(d.keyStage)),
    h1("Things to provide"),
    table(["For", "What", "Why", "Free or cheap ways", "How needed"], kit.map((k) => [k.subject === "general" ? "Everything" : subjectName(k.subject), k.item, k.why, k.cheaper, k.need])),
    ...rulesBlocks(d),
    ...curriculumBlocks(d),
  ];
  const files = {
    "1 Planning guide.docx": writeDocument(title, guide),
    "2 Planning workbook.xlsx": buildWorkbook(d, title),
    "3 Blank planners.docx": writeDocument("Blank planners", blankPlanners(d.keyStage)),
    "For a helper/Everything in plain text.txt": strToU8(writeText(title, text)),
    "For a helper/Lessons.csv": strToU8(`\ufeff${csv([LESSON_HEADERS, ...lessonRows(d)])}`),
    "For a helper/Example lessons.csv": strToU8(`\ufeff${csv([LESSON_HEADERS, ...exampleRows(d)])}`),
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [`Planning pack/${k}`, [v, { level: k.endsWith("x") ? 0 : 6 }]])));
}
