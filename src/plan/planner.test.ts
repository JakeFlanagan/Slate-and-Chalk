import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, asc, eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { children, days, events, lessons, organization, scheduledLessons, schoolYears, timetableSlots } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { importPack, parsePack } from "@/lib/packs";
import { childTimetable, missedCount, reflow, setDaySkipped } from "./planner";
import { typicalEnglishYear } from "./terms";

const H = "plan-household";
let childId = "";

const mathsUnit = {
  pack_version: 1,
  kind: "unit",
  subject: "maths",
  title: "Number to 10",
  startsOn: "2026-10-05",
  lessons: [1, 2, 3, 4, 5].map((n) => ({ title: `Maths ${n}`, activities: [{ id: "a", type: "info", title: "Do it", text: "Count" }] })),
};

async function plannedDates(subject = "maths") {
  return withHousehold(H, async (tx) => {
    const rows = await tx
      .select({ date: days.date, title: lessons.title, status: days.status })
      .from(scheduledLessons)
      .innerJoin(days, eq(days.id, scheduledLessons.dayId))
      .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
      .where(and(eq(scheduledLessons.childId, childId), eq(lessons.subject, subject)))
      .orderBy(asc(days.date));
    return rows.map((r) => `${r.date} ${r.title}`);
  });
}

beforeAll(async () => {
  await db.insert(organization).values({ id: H, name: "Plan", slug: "plan", createdAt: new Date() });
  [{ id: childId }] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Robin" }).returning({ id: children.id }));
  const y = typicalEnglishYear(2026);
  const pack = {
    pack_version: 1,
    kind: "year",
    title: "Setup",
    school_year: y,
    timetable: {
      slots: [
        { days: [1, 2, 3, 4, 5], startsAt: "09:00", minutes: 25, subject: "phonics" },
        { days: [1, 3, 5], startsAt: "09:35", minutes: 30, subject: "maths" },
        { days: [1, 2, 3, 4, 5], startsAt: "10:05", minutes: 20, kind: "break", label: "Snack and outside" },
      ],
    },
    units: [],
  };
  const parsed = parsePack(JSON.stringify(pack));
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  const r = await importPack({ householdId: H, userId: "u", pack: parsed.pack, childId, today: "2026-10-05" });
  expect(r.ok).toBe(true);
});

afterAll(async () => {
  await pool.end();
});

describe("planning a unit", () => {
  it("fills the maths slots from the start date", async () => {
    const parsed = parsePack(JSON.stringify(mathsUnit));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    const r = await importPack({ householdId: H, userId: "u", pack: parsed.pack, childId, today: "2026-10-05" });
    expect(r).toMatchObject({ ok: true, units: 1, placed: 5, unplaced: 0 });
    expect(await plannedDates()).toEqual(["2026-10-05 Maths 1", "2026-10-07 Maths 2", "2026-10-09 Maths 3", "2026-10-12 Maths 4", "2026-10-14 Maths 5"]);
  });

  it("gives new days the timetable as their schedule", async () => {
    const [d] = await withHousehold(H, (tx) => tx.select().from(days).where(and(eq(days.childId, childId), eq(days.date, "2026-10-05"))));
    expect(d.schedule.map((s) => s.label)).toEqual(["Phonics", "Maths", "Snack and outside"]);
  });

  it("skipping a day pushes everything after it along", async () => {
    await withHousehold(H, (tx) => setDaySkipped(tx, H, childId, "2026-10-07", true, "2026-10-05"));
    expect(await plannedDates()).toEqual(["2026-10-05 Maths 1", "2026-10-09 Maths 2", "2026-10-12 Maths 3", "2026-10-14 Maths 4", "2026-10-16 Maths 5"]);
    await withHousehold(H, (tx) => setDaySkipped(tx, H, childId, "2026-10-07", false, "2026-10-05"));
    expect(await plannedDates()).toEqual(["2026-10-05 Maths 1", "2026-10-07 Maths 2", "2026-10-09 Maths 3", "2026-10-12 Maths 4", "2026-10-14 Maths 5"]);
  });

  it("keeps work that happened, and moves a missed lesson forward", async () => {
    await withHousehold(H, async (tx) => {
      const [sl] = await tx
        .select({ id: scheduledLessons.id, dayId: scheduledLessons.dayId, lessonId: scheduledLessons.lessonId })
        .from(scheduledLessons)
        .innerJoin(days, eq(days.id, scheduledLessons.dayId))
        .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
        .where(and(eq(days.date, "2026-10-05"), eq(lessons.subject, "maths")));
      await tx.insert(events).values({ householdId: H, childId, dayId: sl.dayId, scheduledLessonId: sl.id, lessonId: sl.lessonId, kind: "open", by: "child" });
    });
    expect(await withHousehold(H, (tx) => missedCount(tx, childId, "2026-10-12"))).toBe(2);
    const r = await withHousehold(H, (tx) => reflow(tx, H, childId, "2026-10-12"));
    expect(r.moved).toBe(2);
    expect(await plannedDates()).toEqual(["2026-10-05 Maths 1", "2026-10-12 Maths 2", "2026-10-14 Maths 3", "2026-10-16 Maths 4", "2026-10-19 Maths 5"]);
    expect(await withHousehold(H, (tx) => missedCount(tx, childId, "2026-10-12"))).toBe(0);
  });

  it("leaves half-term empty", async () => {
    const big = { ...mathsUnit, title: "Long unit", startsOn: "2026-10-19", lessons: Array.from({ length: 6 }, (_, i) => ({ title: `Long ${i + 1}`, activities: mathsUnit.lessons[0].activities })) };
    const parsed = parsePack(JSON.stringify(big));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    await importPack({ householdId: H, userId: "u", pack: parsed.pack, childId, today: "2026-10-12" });
    const dates = (await plannedDates()).map((d) => d.slice(0, 10));
    expect(dates.some((d) => d >= "2026-10-26" && d <= "2026-10-30")).toBe(false);
    expect(dates).toContain("2026-11-02");
  });

  it("works around a lesson put on a day by hand", async () => {
    const dayPack = {
      pack_version: 1,
      kind: "day",
      title: "Trip",
      lessons: [{ subject: "maths", title: "Shop maths", startsAt: "09:35", activities: mathsUnit.lessons[0].activities }],
    };
    const parsed = parsePack(JSON.stringify(dayPack));
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    await importPack({ householdId: H, userId: "u", pack: parsed.pack, childId, date: "2026-10-14" });
    await withHousehold(H, (tx) => reflow(tx, H, childId, "2026-10-12"));
    const on14 = (await plannedDates()).filter((d) => d.startsWith("2026-10-14"));
    expect(on14).toEqual(["2026-10-14 Shop maths"]);
  });
});

describe("two people planning at once", () => {
  it("doesn't put the same lessons in twice", async () => {
    const before = await plannedDates();
    await Promise.all(Array.from({ length: 5 }, () => withHousehold(H, (tx) => reflow(tx, H, childId, "2026-10-12"))));
    expect(await plannedDates()).toEqual(before);
  });
});

describe("a school year that never ends", () => {
  it("is planned three years ahead at most", async () => {
    await withHousehold(H, async (tx) => {
      const [y] = await tx.insert(schoolYears).values({ householdId: H, label: "Typo", startsOn: "2027-09-01", endsOn: "2199-07-20" }).returning();
      const started = Date.now();
      await reflow(tx, H, childId, "2026-10-12");
      expect(Date.now() - started).toBeLessThan(3000);
      const all = await tx.select({ date: days.date }).from(days);
      expect(all.every((d) => d.date < "2029-11-01")).toBe(true);
      await tx.delete(schoolYears).where(eq(schoolYears.id, y.id));
      await reflow(tx, H, childId, "2026-10-12");
    });
  });
});

describe("spreadsheet import", () => {
  it("turns rows into units by their unit column", async () => {
    const csv = [
      "unit,subject,title,aim,instructions,minutes",
      'Toys,history,"Old and new toys","Sort toys by age","Look at the photos, then sort them",30',
      "Toys,history,Toy museum,Visit,Go to the museum,60",
      "Sounds,phonics,ay,Read ay,Sounds then words,25",
    ].join("\n");
    const parsed = parsePack(csv, "autumn.csv");
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    expect(parsed.pack.kind).toBe("year");
    if (parsed.pack.kind !== "year") return;
    expect(parsed.pack.units.map((u) => [u.title, u.subject, u.lessons.length])).toEqual([
      ["Toys", "history", 2],
      ["Sounds", "phonics", 1],
    ]);
    expect(parsed.pack.units[0].lessons[0].activities[0]).toMatchObject({ type: "info", text: "Look at the photos, then sort them" });
  });

  it("reads extra subjects from an 'also' column", () => {
    const r = parsePack("unit,subject,title,also\nStories,writing,The Gruffalo,reading; art", "x.csv");
    if (!r.ok) throw new Error(r.errors.join("\n"));
    if (r.pack.kind !== "year") return;
    expect(r.pack.units[0].lessons[0].also).toEqual(["reading", "art"]);
  });

  it("says what's missing", () => {
    const r = parsePack("unit,name\nToys,Old toys", "x.csv");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toContain('"subject"');
  });
});

describe("timetable", () => {
  it("is stored one row per day and slot", async () => {
    const { slots } = await withHousehold(H, (tx) => childTimetable(tx, H, childId));
    expect(slots.filter((s) => s.subject === "maths").map((s) => s.weekday)).toEqual([1, 3, 5]);
    expect(await withHousehold(H, (tx) => tx.select().from(timetableSlots))).toHaveLength(13);
  });
});
