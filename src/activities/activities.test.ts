import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { itemsOf } from "./items";
import { parsePack } from "@/lib/packs";
import { describePackErrors, lessonSchema, packSchema } from "./schema";
import { firstGoSummary, liveEvents, scoreActivity, type ScoredEvent } from "./scoring";
import { checkWriting } from "./writing";

const friday = JSON.parse(fs.readFileSync(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"), "utf8"));

describe("pack format", () => {
  it("accepts Friday's home day", () => {
    const r = packSchema.safeParse(friday);
    if (!r.success) throw new Error(describePackErrors(r.error, friday).join("\n"));
    expect(r.data.kind).toBe("day");
    expect(r.data.lessons.map((l) => l.subject)).toEqual(["phonics", "maths", "writing", "history"]);
  });

  it("explains mistakes in plain words", () => {
    const broken = structuredClone(friday);
    broken.lessons[1].activities[3].items[0].answer = 99;
    const r = packSchema.safeParse(broken);
    expect(r.success).toBe(false);
    const msgs = describePackErrors(r.error!, broken);
    expect(msgs.join("\n")).toContain('lesson 2 ("Counting to 10")');
    expect(msgs.join("\n")).toContain("the answer must be one of the options");
  });

  it("rejects duplicate activity ids", () => {
    const broken = structuredClone(friday);
    broken.lessons[0].activities[1].id = broken.lessons[0].activities[0].id;
    expect(packSchema.safeParse(broken).success).toBe(false);
  });
});

describe("items", () => {
  it("lists the scorable pieces of each activity", () => {
    const phonics = packSchema.parse(friday).lessons[0];
    const spell = phonics.activities.find((a) => a.type === "spell")!;
    expect(itemsOf(spell).map((i) => i.key)).toEqual(["stay", "feet", "high", "sheep"]);
    const green = phonics.activities.find((a) => a.id === "green-words")!;
    expect(itemsOf(green)[0]).toMatchObject({ key: "play", parts: ["p", "l", "ay"], oral: true });
  });
});

describe("first go scoring", () => {
  const ev = (id: number, item: string, correct: boolean | null, extra: Partial<ScoredEvent> = {}): ScoredEvent => ({
    id,
    lessonId: "L",
    activityId: "A",
    kind: "answer",
    item,
    value: null,
    correct,
    help: false,
    by: "child",
    ...extra,
  });

  it("counts the first marked attempt only", () => {
    const r = scoreActivity([ev(1, "apples", false), ev(2, "apples", true), ev(3, "stars", true)], "L", "A");
    expect(r.get("apples")).toMatchObject({ firstGo: false, triesToCorrect: 2, correctNow: true });
    expect(r.get("stars")).toMatchObject({ firstGo: true, triesToCorrect: 1 });
    expect(firstGoSummary(r.values())).toEqual({ right: 1, total: 2 });
  });

  it("ignores voided events", () => {
    const events = [ev(1, "night", false, { kind: "mark", by: "teacher" }), ev(2, "x", null, { kind: "void", value: { voids: 1 } }), ev(3, "night", true, { kind: "mark", by: "teacher" })];
    expect(liveEvents(events).map((e) => e.id)).toEqual([3]);
    expect(scoreActivity(events, "L", "A").get("night")?.firstGo).toBe(true);
  });

  it("remembers help without counting it as an attempt", () => {
    const r = scoreActivity([ev(1, "bright", null, { kind: "help", help: true }), ev(2, "bright", true, { kind: "mark", by: "teacher" })], "L", "A");
    expect(r.get("bright")).toMatchObject({ helped: true, firstGo: true });
  });
});

describe("writing check", () => {
  it("finds the misspelt word in a dictation", () => {
    const r = checkWriting("I can see three sheep.", "I can see free sheep");
    expect(r.misspellings).toEqual([{ target: "three", wrote: "free" }]);
    expect(r.fullStop).toBe(false);
    expect(r.capitalStart).toBe(true);
    expect(r.exact).toBe(false);
  });

  it("accepts a perfect copy whatever the case of the first letter", () => {
    expect(checkWriting("The light is bright.", "the light is bright.").exact).toBe(true);
  });

  it("copes with words run together", () => {
    const r = checkWriting("It is sunny in my story", "It is sunihmas storee");
    expect(r.misspellings[0]).toEqual({ target: "sunny", wrote: "sunihmas" });
    expect(r.spaces).toBe(3);
  });
});

describe("broken lesson files", () => {
  it.each([
    { kind: "year", units: 5 },
    { kind: "year", units: [null, 3, { lessons: "x" }] },
    { kind: "unit", lessons: [null, "x"] },
    [],
    null,
    "text",
  ])("give a list of problems and never crash: %j", (raw) => {
    const r = parsePack(JSON.stringify(raw));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
  });

  it("can't hold a number line too long to draw", () => {
    const lesson = (to: number) => ({ subject: "maths", title: "Count", activities: [{ id: "a", type: "numberline", title: "Line", lines: [{ from: 0, to, blanks: [1] }] }] });
    expect(lessonSchema.safeParse(lesson(100)).success).toBe(true);
    expect(lessonSchema.safeParse(lesson(1e15)).success).toBe(false);
  });
});
