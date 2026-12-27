import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FIELDS, boxProblem, fromBoxes, toBoxes } from "./builder";
import { activitySchema, type Activity, type ActivityType } from "./schema";

function activitiesIn(dir: string): Activity[] {
  const out: Activity[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const r = v as Record<string, unknown>;
      if (Array.isArray(r.activities)) for (const a of r.activities) out.push(activitySchema.parse(a));
      else Object.values(r).forEach(walk);
    }
  };
  for (const f of fs.readdirSync(dir)) if (f.endsWith(".json")) walk(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
  return out;
}

const sorted = (a: Activity) => (a.type === "sort" ? a.bins.map((b) => [b.label, a.items.filter((i) => i.bin === b.key).map((i) => i.text)]) : a);

describe("lesson builder boxes", () => {
  it("turns every example activity into boxes and back unchanged", () => {
    const all = activitiesIn(path.join(process.cwd(), "packs", "examples"));
    expect(all.length).toBeGreaterThan(20);
    for (const a of all) {
      const b = toBoxes(a);
      expect(boxProblem(a.type, b), JSON.stringify(b)).toBeNull();
      const back = activitySchema.parse({ ...a, ...fromBoxes(a.type, b) });
      expect(sorted(back)).toEqual(sorted(a));
    }
  });

  it("gives a valid activity for every type's example", () => {
    for (const type of Object.keys(FIELDS) as ActivityType[]) {
      const b = Object.fromEntries(FIELDS[type].map((f) => [f.name, f.kind === "check" ? "yes" : (f.example ?? "")]));
      expect(boxProblem(type, b), type).toBeNull();
      const r = activitySchema.safeParse({ id: "a1", type, title: "Try it", ...fromBoxes(type, b) });
      expect(r.success, `${type}: ${JSON.stringify(r.error?.issues)}`).toBe(true);
    }
  });

  it("reads sums, counting and choices", () => {
    expect(fromBoxes("pad", { items: "3 x 4 = 12\n🍎 x 9\nHow many? | 🐟 x 5", max: "20" })).toEqual({
      items: [{ prompt: "3 x 4", answer: 12 }, { show: "🍎", count: 9, answer: 9 }, { prompt: "How many?", show: "🐟", count: 5, answer: 5 }],
      max: 20,
    });
    expect(fromBoxes("choose", { items: "Which? | red | blue*" })).toEqual({ items: [{ prompt: "Which?", options: ["red", "blue"], answer: "blue" }] });
    expect(boxProblem("choose", { items: "Which? | red | blue" })).toMatch(/needs a \*/);
    expect(boxProblem("pad", { items: "3 + 4", max: "10" })).toMatch(/needs an answer/);
  });
});
