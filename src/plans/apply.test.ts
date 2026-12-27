import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { children, days, lessons, organization, scheduledLessons, schoolYears, timetableSlots, units } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { addPlan, plansInUse, removePlan } from "./apply";
import { levelUnits } from "./ready";

const H = "ready-household";
const today = "2026-12-26";
let who: { householdId: string; userId: string; childId: string; today: string };

const planned = () =>
  withHousehold(H, (tx) =>
    tx.select({ id: scheduledLessons.id, date: days.date, title: lessons.title, status: scheduledLessons.status }).from(scheduledLessons).innerJoin(days, eq(days.id, scheduledLessons.dayId)).innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId)).orderBy(asc(days.date)),
  );
const count = async (t: typeof lessons | typeof units | typeof timetableSlots | typeof schoolYears) => withHousehold(H, async (tx) => (await tx.select().from(t)).filter((r) => !("householdId" in r) || r.householdId === H).length);

beforeAll(async () => {
  await db.insert(organization).values({ id: H, name: "Ready", slug: "ready", createdAt: new Date() });
  const [c] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Sam", schoolYear: "Year 1" }).returning());
  who = { householdId: H, userId: "u", childId: c.id, today };
});

afterAll(async () => {
  await pool.end();
});

describe("a ready-made plan", () => {
  const all = levelUnits("year-1", "essentials").reduce((n, u) => n + u.lessons.length, 0);
  const choice = { stage: "year-1", level: "essentials", start: today, replaceTimetable: false } as const;

  it("sets up the year, the timetable and the lessons in one go", async () => {
    expect(await addPlan(who, choice)).toMatchObject({ ok: true, lessons: all, timetable: true });
    expect(await count(schoolYears)).toBe(1);
    const list = await planned();
    expect(list[0].date).toBe("2027-01-04");
    expect(list.some((l) => l.date > "2027-02-12" && l.date < "2027-02-22")).toBe(false);
  });

  it("adds nothing the second time", async () => {
    expect(await addPlan(who, choice)).toMatchObject({ ok: true, lessons: 0, alreadyThere: all });
  });

  it("comes out again, leaving what was taught", async () => {
    const [first] = await planned();
    await withHousehold(H, (tx) => tx.update(scheduledLessons).set({ status: "done" }).where(eq(scheduledLessons.id, first.id)));
    expect(await withHousehold(H, (tx) => plansInUse(tx, who.childId))).toEqual([{ title: "Year 1: Essentials", taught: 1, total: all }]);
    expect(await removePlan(who, "Someone's own lessons")).toBe(false);
    expect(await removePlan(who, "Year 1: Essentials")).toBe(true);
    expect((await planned()).map((l) => l.id)).toEqual([first.id]);
    expect(await count(lessons)).toBe(1);
    expect(await count(units)).toBe(0);
  });
});
