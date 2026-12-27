import fs from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/db";
import { withSystem } from "@/db/tenant";
import { curriculumForChild, curriculumObjectives, listCurricula, seedBuiltInCurricula, stageForChild } from "./store";

const child = (schoolYear: string | null) => ({ curriculumId: null, schoolYear, dateOfBirth: null });

beforeAll(async () => {
  await seedBuiltInCurricula();
});
afterAll(async () => {
  await pool.end();
});

describe("built-in curricula", () => {
  it("has goals free of planning notes and stray markup", () => {
    const notes = /\bY[1-9]\b|==|\[|\]|`|\*\*|https?:|\b(Autumn|Spring|Summer)( term)? ?[12]\b|half[- ]term/i;
    for (const file of fs.readdirSync("packs/curricula")) {
      const pack = JSON.parse(fs.readFileSync(`packs/curricula/${file}`, "utf8")) as { objectives: { code: string; subject: string; strand?: string; text: string; statutory: boolean }[] };
      for (const o of pack.objectives) {
        expect(`${o.text} ${o.strand ?? ""}`, o.code).not.toMatch(notes);
        if (file.startsWith("england-ks1") && ["re", "pshe"].includes(o.subject)) expect(o.statutory, o.code).toBe(false);
      }
    }
  });

  it("loads every nation and can be loaded again without doubling up", async () => {
    const before = await withSystem(async (tx) => Promise.all((await listCurricula(tx)).filter((c) => c.householdId === null).map(async (c) => [c.slug, (await curriculumObjectives(tx, c.id)).length])));
    await seedBuiltInCurricula();
    const after = await withSystem(async (tx) => Promise.all((await listCurricula(tx)).filter((c) => c.householdId === null).map(async (c) => [c.slug, (await curriculumObjectives(tx, c.id)).length])));
    expect(after).toEqual(before);
    expect(before.map((b) => b[0])).toEqual(
      expect.arrayContaining(["england-eyfs", "england-ks1", "england-ks2", "england-ks3", "england-ks4", "wales-cfw", "scotland-cfe", "northern-ireland"]),
    );
    for (const [slug, n] of before) expect(n, String(slug)).toBeGreaterThan(50);
  });

  it("picks the one for the child's nation and school year", async () => {
    const pick = (year: string | null, region: string) => withSystem(async (tx) => (await curriculumForChild(tx, child(year), region))?.slug);
    expect(await pick("Reception", "england")).toBe("england-eyfs");
    expect(await pick("Year 2", "england")).toBe("england-ks1");
    expect(await pick("Year 5", "england")).toBe("england-ks2");
    expect(await pick("Year 8", "england")).toBe("england-ks3");
    expect(await pick("Year 11", "england")).toBe("england-ks4");
    expect(await pick("P3", "scotland")).toBe("scotland-cfe");
    expect(await pick("Year 3", "wales")).toBe("wales-cfw");
    expect(await pick("P5", "northern_ireland")).toBe("northern-ireland");
  });

  it("starts at the right stage where one curriculum covers every year", () => {
    const levels = ["Early", "First", "Second", "Third", "Fourth"];
    expect(stageForChild(levels, child("P1"), "scotland")).toBe("Early");
    expect(stageForChild(levels, child("P6"), "scotland")).toBe("Second");
    expect(stageForChild(levels, child("S1"), "scotland")).toBe("Third");
    expect(stageForChild(["Year 3", "Year 4", "Year 5", "Year 6"], child("Year 4"), "england")).toBeNull();
  });
});
