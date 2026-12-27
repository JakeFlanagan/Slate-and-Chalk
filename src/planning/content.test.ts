import { describe, expect, it } from "vitest";
import type { KeyStage } from "@/activities/requirements";
import { SUBJECT_IDS } from "@/activities/subjects";
import { WEEK_SUMMARY } from "@/plan/presets";
import { exampleUnits } from "./examples";
import { lessonChecklist, teachingGuide } from "./guide";
import { kitFor } from "./kit";
import { blankPlanners } from "./planners";
import { childQuestions } from "./questions";

const STAGES: KeyStage[] = ["eyfs", "ks1", "ks2", "ks3", "ks4"];
const strings = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : []);

describe.each(STAGES)("planning content for %s", (ks) => {
  it("has a guide of a sensible length", () => {
    const words = strings(teachingGuide(ks)).join(" ").split(/\s+/).length;
    expect(words).toBeGreaterThan(2000);
    expect(words).toBeLessThan(4000);
    expect(lessonChecklist(ks).length).toBeGreaterThanOrEqual(8);
    expect(lessonChecklist(ks).length).toBeLessThanOrEqual(10);
  });

  it("has a kit list and questions", () => {
    const kit = kitFor(ks);
    expect(kit.length).toBeGreaterThanOrEqual(25);
    expect(kit.length).toBeLessThanOrEqual(40);
    expect(new Set(kit.map((k) => k.item)).size).toBe(kit.length);
    for (const k of kit) expect(k.subject === "general" || SUBJECT_IDS.includes(k.subject)).toBe(true);
    const questions = childQuestions(ks);
    expect(questions.length).toBeGreaterThanOrEqual(18);
    expect(questions.length).toBeLessThanOrEqual(24);
    expect(new Set(questions.map((q) => q.question)).size).toBe(questions.length);
  });

  it("has nine planners with a page break between each", () => {
    const blocks = blankPlanners(ks);
    expect(blocks.filter((b) => b.type === "h1")).toHaveLength(9);
    expect(blocks.filter((b) => b.type === "page")).toHaveLength(8);
    for (const b of blocks) if (b.type === "table") for (const r of b.rows) expect(r).toHaveLength(b.head.length);
  });

  it("is plainly written", () => {
    const text = strings([teachingGuide(ks), lessonChecklist(ks), kitFor(ks), childQuestions(ks), blankPlanners(ks), exampleUnits(ks), WEEK_SUMMARY[ks]]);
    for (const t of text) {
      expect(t, t).not.toMatch(/[\u2013\u2014\u2018\u2019\u201c\u201d\u2026]/);
      expect(t, t).not.toMatch(/\b(delve|leverag\w*|utili[sz]e\w*|furthermore|moreover|additionally|essentially|fundamentally|robust|seamless\w*|streamlined|elevate\w*|unlock\w*|empower\w*|foster\w*|harness\w*|holistic\w*|ecosystem\w*|landscape\w*|journey\w*|realm|meaningful\w*|cutting-edge)\b/i);
    }
  });
});
