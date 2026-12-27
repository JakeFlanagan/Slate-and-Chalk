import { describe, expect, it } from "vitest";
import { SUBJECT_IDS } from "@/activities/subjects";
import { COMPOUND_LESSONS, clash, fromMin, snap, toMin, validBlock, weeklyCoverage } from "./timetable";

describe("timetable maths", () => {
  it("converts times", () => {
    expect(toMin("09:35")).toBe(575);
    expect(toMin("09:35:00")).toBe(575);
    expect(fromMin(575)).toBe("09:35");
    expect(snap(573)).toBe(575);
  });

  const day = [
    { id: "a", weekday: 1, startsAt: "09:00", minutes: 25 },
    { id: "b", weekday: 1, startsAt: "09:35", minutes: 30 },
  ];

  it("finds a clash on the same day only", () => {
    expect(clash(day, { weekday: 1, startsAt: "09:20", minutes: 10 })?.id).toBe("a");
    expect(clash(day, { weekday: 2, startsAt: "09:20", minutes: 10 })).toBeUndefined();
  });

  it("lets blocks touch end to start", () => {
    expect(clash(day, { weekday: 1, startsAt: "09:25", minutes: 10 })).toBeUndefined();
  });

  it("ignores the block being moved", () => {
    expect(clash(day, { id: "a", weekday: 1, startsAt: "09:05", minutes: 25 })).toBeUndefined();
  });

  it("rejects odd lengths and times", () => {
    expect(validBlock({ startsAt: "25:00", minutes: 30 })).not.toBeNull();
    expect(validBlock({ startsAt: "09:00", minutes: 2 })).not.toBeNull();
    expect(validBlock({ startsAt: "23:50", minutes: 30 })).not.toBeNull();
    expect(validBlock({ startsAt: "09:00", minutes: 30 })).toBeNull();
  });
});

describe("weekly coverage", () => {
  it("counts a block's extra subjects as shared time", () => {
    const c = weeklyCoverage([
      { kind: "lesson", subject: "writing", alsoSubjects: ["reading", "art"], minutes: 45 },
      { kind: "lesson", subject: "art", minutes: 30 },
      { kind: "routine", subject: null, alsoSubjects: ["pshe"], minutes: 15 },
      { kind: "break", subject: null, minutes: 10 },
    ]);
    expect(c.get("writing")).toEqual({ own: 45, shared: 0 });
    expect(c.get("art")).toEqual({ own: 30, shared: 45 });
    expect(c.get("reading")).toEqual({ own: 0, shared: 45 });
    expect(c.get("pshe")).toEqual({ own: 0, shared: 15 });
    expect(c.has("other")).toBe(false);
  });
});

describe("compound lessons", () => {
  it("each has a real lead subject and real extra subjects, without repeating the lead", () => {
    for (const c of COMPOUND_LESSONS) {
      expect(SUBJECT_IDS).toContain(c.subject);
      expect(c.also?.length).toBeGreaterThan(0);
      for (const a of c.also ?? []) {
        expect(SUBJECT_IDS).toContain(a);
        expect(a).not.toBe(c.subject);
      }
    }
  });

  it("have unique names", () => {
    const names = COMPOUND_LESSONS.map((c) => c.label);
    expect(new Set(names).size).toBe(names.length);
  });
});
