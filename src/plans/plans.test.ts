import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { anyPackSchema, describePackErrors } from "@/activities/schema";
import { parseLessonFile } from "@/lib/packs";
import { typicalEnglishYear } from "@/plan/terms";
import { parsePlanFile } from "./parse";
import { LEVELS, STAGES, WEEKS, levelUnits, planUnits, planWeek, readyPlan } from "./ready";
import { planWorkbook } from "./workbook";

const packs = path.join(process.cwd(), "packs", "curricula");
const codes = new Set(fs.readdirSync(packs).flatMap((f) => (JSON.parse(fs.readFileSync(path.join(packs, f), "utf8")) as { objectives: { code: string }[] }).objectives.map((o) => o.code)));

function sums(text: string): { said: string; right: boolean }[] {
  return [...text.matchAll(/(?<![\d./÷x×+-] ?)(\d+) ([+\-x×÷]) (\d+) = (\d+)(?![\d./])/g)].map(([said, a, op, b, c]) => {
    const [x, y] = [Number(a), Number(b)];
    return { said, right: (op === "+" ? x + y : op === "-" ? x - y : op === "÷" ? x / y : x * y) === Number(c) };
  });
}

describe.each([...STAGES])("the $name plans", (stage) => {
  const units = planUnits(stage.id);

  it("start in weeks that exist and use real curriculum codes", () => {
    for (const u of units) {
      expect(u.week, u.title).toBeGreaterThanOrEqual(1);
      expect(u.week, u.title).toBeLessThanOrEqual(WEEKS);
      expect(u.lessons.length, u.title).toBeGreaterThan(0);
      for (const l of u.lessons) expect(l.objectives.filter((c) => !codes.has(c)), `${u.title}: ${l.title}`).toEqual([]);
    }
  });

  it("have right answers", () => {
    const wrong = units.flatMap((u) =>
      u.lessons.flatMap((l) =>
        l.activities.flatMap((a) =>
          a.type === "pad"
            ? a.items.flatMap((it) => [...sums(`${it.prompt ?? ""} = ${it.answer}`), ...(it.count !== undefined && !it.prompt ? [{ said: `${it.show} x ${it.count} = ${it.answer}`, right: it.count === it.answer }] : [])].filter((s) => !s.right).map((s) => `${u.title}: ${l.title}: ${s.said}`))
            : [],
        ),
      ),
    );
    expect(wrong).toEqual([]);
  });

  it("give every lesson an aim, a time and notes for the parent", () => {
    for (const u of units) for (const l of u.lessons) expect([l.title, Boolean(l.aim), Boolean(l.minutes), l.teacherNotes.length > 0], `${u.title}: ${l.title}`).toEqual([l.title, true, true, true]);
  });

  it("don't repeat a lesson title within a unit", () => {
    for (const u of units) expect(new Set(u.lessons.map((l) => l.title)).size, u.title).toBe(u.lessons.length);
  });

  it.each(LEVELS)("can be used and downloaded at the $name level", (level) => {
    const pack = readyPlan(stage.id, level.id, "2026-09-07", [typicalEnglishYear(2026)], true);
    const r = anyPackSchema.safeParse(pack);
    expect(r.success ? [] : describePackErrors(r.error, pack)).toEqual([]);
    if (!pack.units.length) return;
    const back = parseLessonFile(planWorkbook(pack), "plan.xlsx");
    expect(back.ok ? [] : back.errors).toEqual([]);
    const count = (units: { lessons: unknown[] }[]) => units.reduce((n, u) => n + u.lessons.length, 0);
    if (back.ok && back.pack.kind === "year") expect(count(back.pack.units)).toBe(count(pack.units));
  });

  it.each(LEVELS)("fit the $name week", (level) => {
    const week = planWeek(stage.id, level.id);
    for (const subject of new Set(levelUnits(stage.id, level.id).map((u) => u.subject))) {
      const perWeek = week.filter((s) => s.subject === subject).reduce((n, s) => n + s.days.length, 0);
      const mine = levelUnits(stage.id, level.id).filter((u) => u.subject === subject);
      const starts = [...new Set(mine.map((u) => u.week))];
      starts.forEach((week, i) => {
        const now = mine.filter((u) => u.week === week);
        const room = ((starts[i + 1] ?? WEEKS + 1) - week) * perWeek;
        expect(now.reduce((n, u) => n + u.lessons.length, 0), `${subject}, week ${week} (${now.map((u) => u.title).join(", ")}): more lessons than there's room for`).toBeLessThanOrEqual(room);
      });
    }
  });
});

it("a poem keeps the gap between verses", () => {
  const [u] = parsePlanFile("# Reading\n\n## Week 1: Poems\nx\n\n### Wind\nminutes: 20\naim: Read it.\nnote: Read it.\n@Timed reading: Wind\nOne\nTwo\n\nThree\n");
  expect(u.lessons[0].activities[0]).toMatchObject({ type: "timer", text: "One\nTwo\n\nThree" });
});
