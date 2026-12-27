import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boxProblem, fromBoxes, toBoxes } from "@/activities/builder";
import { itemsOf } from "@/activities/items";
import type { KeyStage } from "@/activities/requirements";
import { activitySchema, unitSchema } from "@/activities/schema";
import { exampleUnits } from "./examples";

const STAGES: KeyStage[] = ["eyfs", "ks1", "ks2", "ks3", "ks4"];
const codesFor = (ks: KeyStage) =>
  ks === "eyfs" ? new Set<string>() : new Set((JSON.parse(readFileSync(`packs/curricula/england-${ks}.json`, "utf8")) as { objectives: { code: string }[] }).objectives.map((o) => o.code));

const sum = (s: string, x?: number): number => {
  const js = s
    .replace(/(\d)\s*(?=x|\()/g, "$1*")
    .replace(/x/g, `(${x})`)
    .trim();
  if (!/^[\d\s+\-*/().]+$/.test(js)) throw new Error(`can't work out ${s}`);
  return Function(`return (${js})`)() as number;
};

describe.each(STAGES)("%s example units", (ks) => {
  const units = exampleUnits(ks);
  const lessons = units.flatMap((u) => u.lessons);
  const activities = lessons.flatMap((l) => l.activities);

  it("has a maths, an English and a third unit, each valid", () => {
    expect(units).toHaveLength(3);
    expect(units[0].subject).toBe("maths");
    expect(["phonics", "reading", "writing"]).toContain(units[1].subject);
    expect(["science", "history", "geography"]).toContain(units[2].subject);
    for (const u of units) {
      expect(unitSchema.safeParse(u).success).toBe(true);
      expect(u.lessons.length).toBeGreaterThanOrEqual(3);
      expect(u.lessons.length).toBeLessThanOrEqual(6);
      expect(u.startsOn).toBeUndefined();
    }
  });

  it("fills in everything a teacher needs", () => {
    for (const l of lessons) {
      for (const k of ["aim", "needs", "warmUp", "minutes"] as const) expect(l[k], `${l.title}: ${k}`).toBeTruthy();
      expect(l.teacherNotes).toHaveLength(4);
      expect(l.activities.length).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(activities.map((a) => a.type)).size).toBeGreaterThanOrEqual(8);
  });

  it("uses real curriculum codes", () => {
    const real = codesFor(ks);
    for (const l of lessons) {
      if (ks !== "eyfs") expect(l.objectives.length, l.title).toBeGreaterThan(0);
      for (const c of l.objectives) expect(real.has(c), c).toBe(true);
    }
  });

  it("can be answered on screen", () => {
    for (const a of activities) {
      const keys = itemsOf(a).map((i) => i.key);
      expect(new Set(keys).size, `${a.title}: ${keys}`).toBe(keys.length);
      if (a.type === "pad") for (const it of a.items) expect(it.answer).toBeLessThanOrEqual(a.max);
      if (a.type === "numberline") for (const ln of a.lines) expect(Math.max(...ln.blanks)).toBeLessThanOrEqual(a.max);
      if (a.type === "choose") for (const it of a.items) expect(new Set(it.options.map(String)).size).toBe(it.options.length);
    }
  });

  it("survives being typed into the lesson form", () => {
    for (const a of activities) {
      const boxes = toBoxes(a);
      expect(boxProblem(a.type, boxes), a.title).toBeNull();
      const { id, title, prompt, teacher } = a;
      expect(activitySchema.parse({ id, type: a.type, title, prompt, teacher, ...fromBoxes(a.type, boxes) })).toEqual(a);
    }
  });

  it("gets every sum right", () => {
    for (const a of activities) {
      if (a.type !== "pad") continue;
      for (const { prompt = "", answer } of a.items) {
        if (/^\d+ [+\-] \d+$/.test(prompt)) expect(sum(prompt), prompt).toBe(answer);
        const equation = /^([^=]*x[^=]*)=([^=]*)$/.exec(prompt);
        if (equation && !prompt.includes("?")) expect(sum(equation[1], answer), prompt).toBeCloseTo(sum(equation[2], answer));
        const fraction = /^(\d+)\/(\d+) of (\d+)$/.exec(prompt);
        if (fraction) expect((Number(fraction[1]) / Number(fraction[2])) * Number(fraction[3]), prompt).toBeCloseTo(answer);
        const top = /^(.+) = \?\/(\d+)$/.exec(prompt);
        if (top) expect(sum(top[1]), prompt).toBeCloseTo(answer / Number(top[2]));
        const bond = /^(?:(\d+) and \?|\? and (\d+)) make (\d+)$/.exec(prompt);
        if (bond) expect(Number(bond[1] ?? bond[2]) + answer, prompt).toBe(Number(bond[3]));
        const more = /^One more than (\d+)$/.exec(prompt);
        if (more) expect(Number(more[1]) + 1).toBe(answer);
      }
    }
  });
});
