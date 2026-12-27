import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { children, lessons, organization, scheduledLessons, user } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { lessonSchema } from "@/activities/schema";
import { loadDay } from "@/lib/days";
import { recordEvent } from "@/lib/record";
import { deleteLesson, putOnDay, saveLesson } from "./library";

const H = "household-library";
const teacher = { type: "teacher" as const, householdId: H, userId: "library-user", childId: "", canEdit: true };
const lesson = (title: string, text: string) => lessonSchema.parse({ subject: "maths", title, activities: [{ id: "a1", type: "challenge", title: "Go", text }] });
let childId: string;

beforeAll(async () => {
  await db.insert(user).values({ id: "library-user", name: "Alex", email: "library@example.com" });
  await db.insert(organization).values({ id: H, name: "Library", slug: "library", createdAt: new Date() });
  [{ id: childId }] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Robin" }).returning({ id: children.id }));
});
afterAll(async () => {
  await pool.end();
});

describe("lessons made in the app", () => {
  it("keeps the lesson as it was on days already taught, and updates the rest", async () => {
    const id = (await withHousehold(H, (tx) => saveLesson(tx, H, null, lesson("Shapes", "Find a circle"))))!;
    const [past, next] = await withHousehold(H, async (tx) => [
      (await putOnDay(tx, H, { lessonId: id, childId, date: "2026-10-05", startsAt: "09:30" }))!,
      (await putOnDay(tx, H, { lessonId: id, childId, date: "2026-10-06", startsAt: null }))!,
    ]);
    const logged = await recordEvent(teacher, past, { lessonId: id, activityId: "a1", kind: "answer", item: "Find a circle", value: "done" });
    expect(Array.isArray(logged)).toBe(true);

    const again = await withHousehold(H, (tx) => saveLesson(tx, H, id, lesson("Shapes 2", "Find a square")));
    expect(again).toBe(id);
    const [a, b] = await withHousehold(H, async (tx) => [await loadDay(tx, past), await loadDay(tx, next)]);
    expect(a!.lessons[0]).toMatchObject({ title: "Shapes", startsAt: "09:30", activities: [{ text: "Find a circle" }] });
    expect(b!.lessons[0]).toMatchObject({ title: "Shapes 2", activities: [{ text: "Find a square" }] });

    expect(await withHousehold(H, (tx) => deleteLesson(tx, id))).toBe("planned");
    await withHousehold(H, (tx) => tx.update(scheduledLessons).set({ status: "done" }).where(eq(scheduledLessons.lessonId, id)));
    expect(await withHousehold(H, (tx) => deleteLesson(tx, id))).toBe("hidden");
    expect((await withHousehold(H, (tx) => loadDay(tx, past)))!.lessons).toHaveLength(1);
  });

  it("deletes a lesson nobody used, and won't touch another household's", async () => {
    const id = (await withHousehold(H, (tx) => saveLesson(tx, H, null, lesson("Spare", "Hop"))))!;
    expect(await withHousehold("household-a", (tx) => saveLesson(tx, "household-a", id, lesson("Stolen", "Hop")))).toBeNull();
    expect(await withHousehold("household-a", (tx) => deleteLesson(tx, id))).toBe("missing");
    expect(await withHousehold(H, (tx) => deleteLesson(tx, id))).toBe("deleted");
    expect(await withHousehold(H, (tx) => tx.select().from(lessons).where(eq(lessons.id, id)))).toHaveLength(0);
  });
});
