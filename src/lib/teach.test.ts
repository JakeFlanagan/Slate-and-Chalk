import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { children, events, organization, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { packSchema } from "@/activities/schema";
import { createPairingCode, deviceFromToken, redeemPairingCode } from "./devices";
import { importPack, parsePack } from "./packs";
import { recordEvent, setState } from "./record";
import { forChild, loadDay, loadSnapshot, type DayActor } from "./days";

const H = "teach-household";
const OTHER = "other-household";
let childId = "";
let otherChildId = "";
let dayId = "";
const friday = fs.readFileSync(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"), "utf8");

const teacher = (canEdit = true): DayActor => ({ type: "teacher", userId: "u1", householdId: H, childId, canEdit });

beforeAll(async () => {
  await db.insert(organization).values([
    { id: H, name: "Teach", slug: "teach", createdAt: new Date() },
    { id: OTHER, name: "Other", slug: "other", createdAt: new Date() },
  ]);
  [{ id: childId }] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Robin" }).returning({ id: children.id }));
  [{ id: otherChildId }] = await withHousehold(OTHER, (tx) => tx.insert(children).values({ householdId: OTHER, name: "Other" }).returning({ id: children.id }));
});

afterAll(async () => {
  await pool.end();
});

describe("pairing a child's screen", () => {
  it("a code works once and gives a device token for that child", async () => {
    const { code } = await createPairingCode(H, childId, "u1");
    const r = await redeemPairingCode(code, "Robin's laptop");
    expect(r?.childName).toBe("Robin");
    const device = await deviceFromToken(r!.token);
    expect(device).toMatchObject({ householdId: H, childId });
    expect(await redeemPairingCode(code, "again")).toBeNull();
  });

  it("wrong codes and junk tokens get nothing", async () => {
    expect(await redeemPairingCode("000000", "x")).toBeNull();
    expect(await deviceFromToken("not-a-real-token-at-all-xxxxxxxx")).toBeNull();
  });

  it("can't make a code for another household's child", async () => {
    await expect(createPairingCode(H, otherChildId, "u1")).rejects.toThrow();
  });
});

describe("loading a day pack", () => {
  it("rejects a broken file with readable reasons", () => {
    const r = parsePack('{"pack_version":1,"kind":"day","title":"x","lessons":[]}');
    expect(r.ok).toBe(false);
  });

  it("puts Friday on Robin's calendar", async () => {
    const parsed = parsePack(friday);
    if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
    const r = await importPack({ householdId: H, userId: "u1", pack: parsed.pack, childId });
    expect(r.ok).toBe(true);
    dayId = (r as { dayId: string }).dayId;
    const day = await withHousehold(H, (tx) => loadDay(tx, dayId));
    expect(day?.lessons.map((l) => l.title)).toEqual(["New sounds: ay, ee, igh", "Counting to 10", "My new story", "Past and present"]);
    expect(day?.lessons[1].startsAt).toBe("09:35");
  });

  it("keeps the adult's notes off the child's screen", async () => {
    const day = (await withHousehold(H, (tx) => loadDay(tx, dayId)))!;
    expect(day.lessons.some((l) => l.teacherNotes.length > 0)).toBe(true);
    const seen = JSON.stringify(forChild(day));
    for (const l of day.lessons) {
      for (const note of l.teacherNotes) expect(seen).not.toContain(JSON.stringify(note));
      for (const a of l.activities) if (a.teacher) expect(seen).not.toContain(JSON.stringify(a.teacher));
    }
  });

  it("won't load a day for another household's child", async () => {
    const r = await importPack({ householdId: H, userId: "u1", pack: packSchema.parse(JSON.parse(friday)), childId: otherChildId, date: "2026-10-03" });
    expect(r.ok).toBe(false);
  });
});

describe("recording work", () => {
  const lesson = (i: number) => withHousehold(H, (tx) => loadDay(tx, dayId)).then((d) => d!.lessons[i]);
  const child = (): DayActor => ({ type: "child", deviceId: "d", householdId: H, childId });

  it("the server marks tapped answers, not the screen", async () => {
    const maths = await lesson(1);
    const wrong = await recordEvent(child(), dayId, { lessonId: maths.lessonId, activityId: "count-them", kind: "answer", item: "🍎 × 9", value: 8, correct: true });
    expect(Array.isArray(wrong) && wrong[0].correct).toBe(false);
    const right = await recordEvent(child(), dayId, { lessonId: maths.lessonId, activityId: "count-them", kind: "answer", item: "🍎 × 9", value: 9 });
    expect(Array.isArray(right) && right[0].correct).toBe(true);
  });

  it("checks spelling box by box", async () => {
    const phonics = await lesson(0);
    const r = await recordEvent(child(), dayId, { lessonId: phonics.lessonId, activityId: "spell-it", kind: "answer", item: "sheep", value: ["sh", "ee", "p"] });
    expect(Array.isArray(r) && r[0].correct).toBe(true);
    const r2 = await recordEvent(child(), dayId, { lessonId: phonics.lessonId, activityId: "spell-it", kind: "answer", item: "high", value: ["h", "i"] });
    expect(Array.isArray(r2) && r2[0].correct).toBe(false);
  });

  it("logs each misspelling from dictated writing", async () => {
    const phonics = await lesson(0);
    const r = await recordEvent(teacher(), dayId, { lessonId: phonics.lessonId, activityId: "hold-a-sentence", kind: "written", value: "I can see free sheep" });
    expect(Array.isArray(r)).toBe(true);
    const rows = r as { kind: string; item: string | null; value: unknown; correct: boolean | null }[];
    expect(rows[0]).toMatchObject({ kind: "written", correct: false });
    expect(rows[1]).toMatchObject({ kind: "misspell", item: "three", value: "free" });
  });

  it("a child's screen can't mark its own work or move itself", async () => {
    const phonics = await lesson(0);
    const r = await recordEvent(child(), dayId, { lessonId: phonics.lessonId, activityId: "green-words", kind: "mark", item: "night", correct: true });
    expect(r).toEqual({ error: "not allowed" });
    expect(await setState(child(), dayId, "goto", { lessonId: phonics.lessonId, n: 1 })).toEqual({ error: "not allowed" });
  });

  it("viewers can watch but not mark", async () => {
    const phonics = await lesson(0);
    const r = await recordEvent(teacher(false), dayId, { lessonId: phonics.lessonId, activityId: "green-words", kind: "mark", item: "night", correct: true });
    expect("error" in r).toBe(true);
  });

  it("finishing a lesson marks it done and the day under way", async () => {
    const history = await lesson(3);
    await recordEvent(child(), dayId, { lessonId: history.lessonId, kind: "done" });
    const [sl] = await withHousehold(H, (tx) => tx.select().from(scheduledLessons).where(eq(scheduledLessons.id, history.scheduledId)));
    expect(sl.status).toBe("done");
    const day = await withHousehold(H, (tx) => loadDay(tx, dayId));
    expect(day?.status).toBe("in_progress");
  });

  it("a day with work logged can't be overwritten by a new import", async () => {
    const r = await importPack({ householdId: H, userId: "u1", pack: packSchema.parse(JSON.parse(friday)), childId });
    expect(r.ok).toBe(false);
  });

  it("another household can't see any of it", async () => {
    const snap = await withHousehold(OTHER, (tx) => loadSnapshot(tx, dayId));
    expect(snap.events).toEqual([]);
    expect(await withHousehold(OTHER, (tx) => tx.select().from(events))).toEqual([]);
  });
});
