import { describe, expect, it } from "vitest";
import { addDays, easterSunday, isISODate, weekday } from "./dates";
import { plan, type Slot } from "./scheduler";
import { openOn, typicalEnglishYear } from "./terms";

describe("dates", () => {
  it("knows Easter", () => {
    expect(easterSunday(2027)).toBe("2027-03-28");
    expect(easterSunday(2028)).toBe("2028-04-16");
  });
  it("counts weekdays from Monday", () => {
    expect(weekday("2026-10-05")).toBe(1);
    expect(weekday("2026-10-04")).toBe(7);
  });
});

describe("real dates", () => {
  it.each(["2027-02-29", "2026-02-30", "2026-13-01", "2026-00-10", "0202-01-01", "9999-12-31", "2026-1-5", "05/10/2026", "", null])("turns away %j", (d) => {
    expect(isISODate(d)).toBe(false);
  });
  it.each(["2028-02-29", "2026-10-05"])("takes %s", (d) => {
    expect(isISODate(d)).toBe(true);
  });
});

describe("typical English year", () => {
  const y = typicalEnglishYear(2026);
  it("matches the usual shape", () => {
    expect(y.terms.filter((t) => t.kind === "half_term").map((t) => t.name)).toEqual(["Autumn 1", "Autumn 2", "Spring 1", "Spring 2", "Summer 1", "Summer 2"]);
    expect(y.startsOn).toBe("2026-09-07");
    expect(y.terms.find((t) => t.name === "Spring 1")?.startsOn).toBe("2027-01-04");
    expect(y.terms.find((t) => t.name === "Summer 1")?.startsOn).toBe("2027-04-12");
    expect(y.terms.find((t) => t.name === "Summer 2")?.startsOn).toBe("2027-06-07");
  });
  it("closes the holidays", () => {
    expect(openOn("2026-10-26", [y])).toBe(false);
    expect(openOn("2026-12-25", [y])).toBe(false);
    expect(openOn("2027-01-04", [y])).toBe(true);
    expect(openOn("2027-08-10", [y])).toBe(false);
  });
  it("has no gaps or overlaps between terms", () => {
    for (let i = 1; i < y.terms.length; i++) {
      const gap = addDays(y.terms[i - 1].endsOn, 1);
      expect(y.terms[i].startsOn >= gap).toBe(true);
      expect(Number(new Date(y.terms[i].startsOn)) - Number(new Date(y.terms[i - 1].endsOn))).toBeLessThanOrEqual(3 * 86_400_000);
    }
  });
});

describe("scheduler", () => {
  const slots: Slot[] = [
    ...[1, 2, 3, 4, 5].map((d) => ({ id: `ph${d}`, weekday: d, startsAt: "09:00", minutes: 25, subject: "phonics" })),
    ...[1, 3, 5].map((d) => ({ id: `ma${d}`, weekday: d, startsAt: "09:35", minutes: 30, subject: "maths" })),
  ];
  const base = { slots, from: "2026-10-05", until: "2026-12-31", isOpen: () => true, occupied: new Set<string>() };

  it("fills a subject's slots in order", () => {
    const r = plan({ ...base, assignments: [{ id: "A", subject: "maths", startsOn: "2026-10-05", lessons: ["m1", "m2", "m3", "m4"] }] });
    expect(r.placements.map((p) => [p.lessonId, p.date])).toEqual([
      ["m1", "2026-10-05"],
      ["m2", "2026-10-07"],
      ["m3", "2026-10-09"],
      ["m4", "2026-10-12"],
    ]);
  });

  it("skips closed days, pushing everything along", () => {
    const r = plan({ ...base, isOpen: (d) => d !== "2026-10-06", assignments: [{ id: "A", subject: "phonics", startsOn: "2026-10-05", lessons: ["p1", "p2", "p3"] }] });
    expect(r.placements.map((p) => p.date)).toEqual(["2026-10-05", "2026-10-07", "2026-10-08"]);
  });

  it("never uses a slot that's already taken", () => {
    const r = plan({ ...base, occupied: new Set(["2026-10-05|ph1"]), assignments: [{ id: "A", subject: "phonics", startsOn: "2026-10-05", lessons: ["p1"] }] });
    expect(r.placements[0].date).toBe("2026-10-06");
  });

  it("starts no earlier than today or the unit's start", () => {
    const r = plan({ ...base, from: "2026-10-07", assignments: [{ id: "A", subject: "maths", startsOn: "2026-10-01", lessons: ["m1"] }] });
    expect(r.placements[0].date).toBe("2026-10-07");
    const r2 = plan({ ...base, assignments: [{ id: "B", subject: "maths", startsOn: "2026-10-20", lessons: ["m1"] }] });
    expect(r2.placements[0].date).toBe("2026-10-21");
  });

  it("runs a second unit of the same subject after the first", () => {
    const r = plan({
      ...base,
      assignments: [
        { id: "B", subject: "maths", startsOn: "2026-10-06", lessons: ["b1"] },
        { id: "A", subject: "maths", startsOn: "2026-10-05", lessons: ["a1", "a2"] },
      ],
    });
    expect(r.placements.map((p) => p.lessonId)).toEqual(["a1", "a2", "b1"]);
    expect(r.placements.map((p) => p.date)).toEqual(["2026-10-05", "2026-10-07", "2026-10-09"]);
  });

  it("reports lessons that don't fit before the end", () => {
    const r = plan({ ...base, until: "2026-10-06", assignments: [{ id: "A", subject: "maths", startsOn: "2026-10-05", lessons: ["m1", "m2"] }] });
    expect(r.unplaced).toEqual([{ assignmentId: "A", lessonIds: ["m2"] }]);
  });

  it("ignores subjects with no slot", () => {
    const r = plan({ ...base, assignments: [{ id: "A", subject: "history", startsOn: "2026-10-05", lessons: ["h1"] }] });
    expect(r.placements).toEqual([]);
    expect(r.unplaced[0].lessonIds).toEqual(["h1"]);
  });
});
