import { describe, expect, it } from "vitest";
import { subjectRule, type KeyStage } from "@/activities/requirements";
import { SUBJECT_IDS } from "@/activities/subjects";
import { KS1_WEEK, WEEK_SUMMARY, suggestedWeek } from "./presets";
import { clash, toMin, validBlock } from "./timetable";

const STAGES: KeyStage[] = ["eyfs", "ks1", "ks2", "ks3", "ks4"];
// [fewest, most] minutes of lessons in a day, and when the day must be over
const LIMITS: Record<KeyStage, { least: number; most: number; end: string }> = {
  eyfs: { least: 60, most: 105, end: "15:00" },
  ks1: { least: 120, most: 180, end: "15:15" },
  ks2: { least: 180, most: 240, end: "15:30" },
  ks3: { least: 200, most: 250, end: "15:45" },
  ks4: { least: 220, most: 270, end: "16:00" },
};

const blocksOf = (ks: KeyStage) =>
  suggestedWeek(ks).flatMap((b, i) => b.days.map((d) => ({ id: `${i}-${d}`, weekday: d, startsAt: b.at, minutes: b.min, subject: b.subject, kind: b.kind, label: b.label })));

it("keeps the KS1 week as it was", () => {
  expect(suggestedWeek("ks1")).toBe(KS1_WEEK);
});

describe.each(STAGES)("the suggested %s week", (ks) => {
  const blocks = blocksOf(ks);
  const days = [1, 2, 3, 4, 5];

  it("covers every essential and recommended subject for England", () => {
    const needed = SUBJECT_IDS.filter((s) => s !== "other" && subjectRule("england", ks, s).tier !== "optional");
    const covered = new Set(blocks.map((b) => b.subject).filter(Boolean));
    expect(needed.filter((s) => !covered.has(s))).toEqual([]);
  });

  it("has literacy and maths every weekday", () => {
    for (const d of days) {
      const today = blocks.filter((b) => b.weekday === d).map((b) => b.subject);
      expect(today).toContain("maths");
      if (ks === "ks3" || ks === "ks4") expect(today.includes("reading") || today.includes("writing")).toBe(true);
      else for (const s of ["reading", "writing"]) expect(today).toContain(s);
      if (ks === "eyfs" || ks === "ks1") expect(today).toContain("phonics");
    }
  });

  it("has valid blocks and no overlaps", () => {
    for (const b of blocks) {
      expect(validBlock(b)).toBeNull();
      expect(clash(blocks, b)).toBeUndefined();
      expect(b.kind === "lesson" ? b.subject : b.label).toBeTruthy();
    }
  });

  it("is the right length for the age, with breaks and lunch", () => {
    for (const d of days) {
      const today = blocks.filter((b) => b.weekday === d);
      const taught = today.filter((b) => b.kind === "lesson").reduce((n, b) => n + b.minutes, 0);
      expect(taught).toBeGreaterThanOrEqual(LIMITS[ks].least);
      expect(taught).toBeLessThanOrEqual(LIMITS[ks].most);
      expect(today.filter((b) => b.kind === "break").length).toBeGreaterThanOrEqual(2);
      expect(today.some((b) => /lunch/i.test(b.label ?? ""))).toBe(true);
      expect(Math.max(...today.map((b) => toMin(b.startsAt) + b.minutes))).toBeLessThanOrEqual(toMin(LIMITS[ks].end));
    }
  });

  it("has a plain summary", () => {
    expect(WEEK_SUMMARY[ks].length).toBeGreaterThan(80);
  });
});
