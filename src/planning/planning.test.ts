import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, asc, eq } from "drizzle-orm";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { db, pool } from "@/db";
import { children, days, lessons, organization, scheduledLessons, schoolYears, timetableSlots, units } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { seedBuiltInCurricula } from "@/curriculum/store";
import { importPack, parseLessonFile } from "@/lib/packs";
import { readWorkbook, writeWorkbook, type Cell } from "@/office/xlsx";
import { cellFromActivity, activityFromCells, typeLabel } from "./cells";
import { gatherPack, type PackChoice } from "./data";
import { exampleUnits } from "./examples";
import { buildPack } from "./pack";
import { readTime } from "./read";
import { LESSON_HEADERS, buildWorkbook } from "./workbook";
import { stageIsForYear, yearName, yearOf } from "./year";

const H = "pack-household";
const today = "2026-12-26";
let child: typeof children.$inferSelect;

const choice = (more: Partial<PackChoice> = {}): PackChoice => ({ child, region: "england", today, yearNumber: 1, yearStart: 2026, termName: "Spring 1", withName: false, ...more });
const gather = (more: Partial<PackChoice> = {}) => withHousehold(H, (tx) => gatherPack(tx, H, choice(more)));

function fillIn(book: Uint8Array, write: (rows: string[][]) => void): Uint8Array {
  const sheets = readWorkbook(book);
  return writeWorkbook(
    sheets.map((s) => {
      const rows: string[][] = [];
      for (const r of s.rows) rows[r.n - 1] = r.cells;
      const all = Array.from(rows, (r) => r ?? []);
      if (s.name === "Lessons") write(all);
      return { name: s.name, widths: [], rows: all as Cell[][] };
    }),
  );
}

async function load(bytes: Uint8Array, more: { replaceTimetable?: boolean } = {}) {
  const parsed = parseLessonFile(bytes, "Planning workbook.xlsx");
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return importPack({ householdId: H, userId: "u", pack: parsed.pack, childId: child.id, today, topUp: parsed.topUp, ...more });
}

const col = (name: string) => LESSON_HEADERS.indexOf(name);

beforeAll(async () => {
  await seedBuiltInCurricula();
  await db.insert(organization).values({ id: H, name: "Pack", slug: "pack", createdAt: new Date() });
  [child] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Robin", schoolYear: "Year 1" }).returning());
});

afterAll(async () => {
  await pool.end();
});

describe("the planning pack", () => {
  it("works before there's a timetable or term dates", async () => {
    const d = await gather();
    expect(d.slotsSuggested).toBe(true);
    expect(d.year.typical).toBe(true);
    expect(d.spaces.length).toBeGreaterThan(50);
    expect(d.spaces.every((s) => s.term === "Spring 1" && s.date > today)).toBe(true);
    expect(d.goals.filter((g) => g.thisYear).every((g) => g.stage === "Year 1" || g.stage === "KS1")).toBe(true);
  });

  it("holds every file, and keeps the child's name out unless asked", async () => {
    const files = unzipSync(buildPack(await gather()));
    expect(Object.keys(files).map((f) => f.replace("Planning pack/", ""))).toEqual([
      "1 Planning guide.docx",
      "2 Planning workbook.xlsx",
      "3 Blank planners.docx",
      "For a helper/Everything in plain text.txt",
      "For a helper/Lessons.csv",
      "For a helper/Example lessons.csv",
    ]);
    const inside = (f: Uint8Array) => Object.values(unzipSync(f)).map((x) => strFromU8(x)).join("");
    const all = Object.entries(files).map(([k, v]) => (/x$/.test(k) ? inside(v) : strFromU8(v))).join("");
    expect(all).not.toContain("Robin");
    const named = unzipSync(buildPack(await gather({ withName: true })));
    expect(inside(named["Planning pack/1 Planning guide.docx"])).toContain("Robin");
  });

  it("asks for a title before loading an empty workbook", async () => {
    const r = parseLessonFile(buildWorkbook(await gather(), "Pack"), "w.xlsx");
    expect(r).toMatchObject({ ok: false, errors: [expect.stringContaining("no new lessons")] });
  });

  it("loads the filled-in lessons, and leaves them alone the second time", async () => {
    const book = buildWorkbook(await gather(), "Pack");
    const filled = fillIn(book, (rows) => {
      const maths = rows.filter((r) => r[0] === "Maths" && r[5] === "To write");
      maths[0][2] = "Pairs that make 10";
      maths[0][3] = "Adding to 20";
      maths[0][col("Curriculum codes")] = "MA-Y1-09, NOT-A-CODE";
      maths[0][col("Activity 1")] = "Number answers";
      maths[0][col("Activity 1 content")] = "7 + 3 = 10\n4 + 3 = 7";
      maths[1][2] = "Counting on";
      maths[1][3] = "Adding to 20";
    });
    const first = await load(filled);
    expect(first).toMatchObject({ ok: true, lessons: 2, unplaced: 0, timetable: true });
    expect(first.ok && first.notes?.join(" ")).toContain("NOT-A-CODE");
    expect(await load(filled)).toMatchObject({ ok: true, lessons: 0, alreadyThere: 2 });

    const planned = await withHousehold(H, (tx) =>
      tx.select({ title: lessons.title, date: days.date, codes: lessons.objectiveCodes }).from(scheduledLessons).innerJoin(days, eq(days.id, scheduledLessons.dayId)).innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId)).where(and(eq(scheduledLessons.childId, child.id))).orderBy(asc(days.date)),
    );
    expect(planned.map((p) => p.title)).toEqual(["Pairs that make 10", "Counting on"]);
    expect(planned[0]).toMatchObject({ date: "2027-01-04", codes: ["MA-Y1-09"] });
    expect(await withHousehold(H, (tx) => tx.select().from(schoolYears))).toHaveLength(1);
  });

  it("shows planned lessons in the next pack and adds more to the same unit", async () => {
    const d = await gather();
    expect(d.slotsSuggested).toBe(false);
    expect(d.spaces.filter((s) => s.written).map((s) => s.written!.title)).toEqual(["Pairs that make 10", "Counting on"]);
    const more = fillIn(buildWorkbook(d, "Pack"), (rows) => {
      const next = rows.find((r) => r[0] === "Maths" && r[5] === "To write")!;
      next[2] = "Taking away";
      next[3] = "Adding to 20";
    });
    expect(await load(more)).toMatchObject({ ok: true, lessons: 1, alreadyThere: 0 });
    expect(await withHousehold(H, (tx) => tx.select({ title: units.title }).from(units))).toEqual([{ title: "Adding to 20" }]);
  });

  it("only replaces the timetable when asked", async () => {
    const count = () => withHousehold(H, async (tx) => (await tx.select().from(timetableSlots)).length);
    const before = await count();
    const book = readWorkbook(buildWorkbook(await gather(), "Pack"));
    const changed = writeWorkbook(
      book.map((s) => ({
        name: s.name,
        widths: [],
        rows: s.name === "Timetable" ? [["Day", "Starts", "Minutes", "What"], ["Mon", "9.30", "30", "Maths"], ["Tuesday", "1pm", "60", "Swimming"]] : s.name === "Lessons" ? [["Subject", "Lesson title"], ["Maths", "Extra"]] : s.rows.map((r) => r.cells as Cell[]),
      })),
    );
    await load(changed);
    expect(await count()).toBe(before);
    await load(changed, { replaceTimetable: true });
    expect(await count()).toBe(2);
  });

  it("says which row and activity needs fixing", async () => {
    const csv = `Subject,Lesson title,Activity 1,Activity 1 content\nMaths,Sums,Choose one,Which is bigger? | 3 | 7\nCooking,Bread,,\nMaths,,Talk,What did you see?`;
    const r = parseLessonFile(strToU8(csv), "lessons.csv");
    expect(!r.ok && r.errors).toEqual([expect.stringMatching(/Row 2, activity 1.*\*/), expect.stringMatching(/Row 3: "Cooking"/), "Row 4: no title."]);
  });

  it("turns away files it can't read", () => {
    for (const [name, bytes] of [["a.docx", strToU8("PK")], ["a.zip", strToU8("PK")], ["a.xlsx", strToU8("PK nonsense")], ["a.xlsx", zipSync({ "x.txt": strToU8("hi") })]] as const) expect(parseLessonFile(bytes, name).ok).toBe(false);
  });

  it("refuses a workbook that unpacks to something enormous", () => {
    const bomb = zipSync({ "xl/workbook.xml": strToU8("<workbook/>"), "xl/sharedStrings.xml": new Uint8Array(41 * 1024 * 1024) });
    expect(parseLessonFile(bomb, "a.xlsx")).toMatchObject({ ok: false, errors: ["That workbook is too big to load."] });
  });
});

describe("example lessons", () => {
  it("survive being written to the workbook and read back", () => {
    for (const ks of ["eyfs", "ks1", "ks2", "ks3", "ks4"] as const)
      for (const l of exampleUnits(ks).flatMap((u) => u.lessons))
        for (const a of l.activities) {
          const r = activityFromCells(a.id, { type: typeLabel(a.type), title: a.title, prompt: a.prompt ?? "", content: cellFromActivity(a) });
          expect(r.problem, `${ks}: ${l.title}: ${a.title}`).toBeUndefined();
          expect(cellFromActivity(r.activity!)).toBe(cellFromActivity(a));
        }
  });

  it("fit in the workbook's five activity columns", () => {
    for (const ks of ["eyfs", "ks1", "ks2", "ks3", "ks4"] as const) for (const l of exampleUnits(ks).flatMap((u) => u.lessons)) expect(l.activities.length, l.title).toBeLessThanOrEqual(5);
  });
});

describe("years and times", () => {
  it("works out the school year from a birthday", () => {
    expect(yearOf({ schoolYear: null, dateOfBirth: "2020-10-02" }, "2026-12-26")).toBe(1);
    expect(yearOf({ schoolYear: null, dateOfBirth: "2021-08-31" }, "2026-12-26")).toBe(1);
    expect(yearOf({ schoolYear: null, dateOfBirth: "2021-09-01" }, "2026-12-26")).toBe(0);
    expect(yearOf({ schoolYear: "P3", dateOfBirth: null }, "2026-12-26")).toBe(2);
    expect(yearName("scotland", 7)).toBe("S1");
    expect(stageIsForYear("Years 3 and 4", 4)).toBe(true);
    expect(stageIsForYear("Year 5", 4)).toBe(false);
  });

  it("reads times however they're typed", () => {
    expect(["9:30", "09.30", "1pm", "1:15 pm", "12am", "13:00:00", "0.385416666666667", "25:00", "soon"].map(readTime)).toEqual(["09:30", "09:30", "13:00", "13:15", "00:00", "13:00", "09:15", null, null]);
  });
});
