import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db, pool } from "@/db";
import { activityLog, children, evidence, objectiveStatus, objectives, organization, readingLog, reportNotes } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { curriculumObjectives, listCurricula, saveCurriculum, seedBuiltInCurricula } from "@/curriculum/store";
import { importPack, parsePack } from "@/lib/packs";
import { recordEvent } from "@/lib/record";
import { loadDay, type DayActor } from "@/lib/days";
import { evidenceNames, reportMarkdown } from "./markdown";
import { reportPeriod } from "./periods";
import { buildReport } from "./report";

const H = "records-household";
const OTHER = "records-other";
let childId = "";
let dayId = "";
const friday = fs.readFileSync(path.join(process.cwd(), "packs/examples/2026-10-02-home-day.json"), "utf8");

beforeAll(async () => {
  await db.insert(organization).values([
    { id: H, name: "Records", slug: "records", createdAt: new Date() },
    { id: OTHER, name: "Other", slug: "records-other", createdAt: new Date() },
  ]);
  [{ id: childId }] = await withHousehold(H, (tx) => tx.insert(children).values({ householdId: H, name: "Robin" }).returning({ id: children.id }));
  const parsed = parsePack(friday);
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  const r = await importPack({ householdId: H, userId: "u1", pack: parsed.pack, childId });
  dayId = (r as { dayId: string }).dayId;
});

afterAll(async () => {
  await pool.end();
});

describe("the curriculum library", () => {
  it("seeds the England KS1 curriculum for every household to read", async () => {
    expect(await seedBuiltInCurricula()).toBeGreaterThan(0);
    await seedBuiltInCurricula(); // a second run updates, never duplicates
    for (const hh of [H, OTHER]) {
      const list = await withHousehold(hh, (tx) => listCurricula(tx));
      const eng = list.find((c) => c.slug === "england-ks1");
      expect(eng).toBeTruthy();
      const objs = await withHousehold(hh, (tx) => curriculumObjectives(tx, eng!.id));
      expect(objs.length).toBe(264);
      expect(new Set(objs.map((o) => o.code)).size).toBe(objs.length);
    }
  });

  it("keeps an uploaded curriculum private to its household", async () => {
    await withHousehold(H, (tx) =>
      saveCurriculum(tx, H, {
        kind: "curriculum",
        pack_version: 1,
        slug: "our-scheme",
        name: "Our scheme",
        objectives: [{ code: "OS-1", subject: "maths", stage: "Year 1", text: "Count to 20", statutory: true }],
      } as never),
    );
    expect((await withHousehold(H, listCurricula)).some((c) => c.slug === "our-scheme")).toBe(true);
    expect((await withHousehold(OTHER, listCurricula)).some((c) => c.slug === "our-scheme")).toBe(false);
  });
});

describe("weekly log", () => {
  it("gathers lessons, scores, reading, activities, evidence and notes for the week", async () => {
    const day = await withHousehold(H, (tx) => loadDay(tx, dayId));
    const maths = day!.lessons[1];
    const teacher: DayActor = { type: "teacher", userId: "u1", householdId: H, childId, canEdit: true };
    await recordEvent(teacher, dayId, { lessonId: maths.lessonId, activityId: "count-them", kind: "answer", item: "🍎 × 9", value: 9 });
    await recordEvent(teacher, dayId, { lessonId: maths.lessonId, activityId: "count-them", kind: "answer", item: "🚗 × 4", value: 3 });
    await recordEvent(teacher, dayId, { lessonId: maths.lessonId, kind: "done", value: { status: "done" } });

    await withHousehold(H, async (tx) => {
      await tx.insert(readingLog).values({ householdId: H, childId, readOn: "2026-10-01", title: "The Town Musicians", mode: "together" });
      await tx.insert(activityLog).values({ householdId: H, childId, happenedOn: "2026-10-03", kind: "club", title: "Judo", minutes: 60 });
      await tx.insert(evidence).values([
        { householdId: H, childId, kind: "photo", storageKey: "x/1.jpg", mime: "image/jpeg", bytes: 10, caption: "three sheep", subject: "phonics", takenOn: "2026-10-02" },
        { householdId: H, childId, kind: "photo", storageKey: "x/2.jpg", mime: "image/jpeg", bytes: 10, caption: "three sheep", subject: "phonics", takenOn: "2026-10-02" },
        { householdId: H, childId, kind: "photo", storageKey: "x/3.jpg", mime: "image/jpeg", bytes: 10, caption: "last week", takenOn: "2026-09-25" },
      ]);
      await tx.insert(reportNotes).values({ householdId: H, childId, kind: "week", startsOn: "2026-09-28", sections: { summary: "Smashed it." } });
      const [o] = await tx.select().from(objectives).where(eq(objectives.code, "MA-Y1-01"));
      if (o) await tx.insert(objectiveStatus).values({ householdId: H, childId, objectiveId: o.id, status: "secure", statusOn: "2026-10-02" });
    });

    const period = reportPeriod("week", "2026-10-02", "2026-10-02", []);
    expect(period).toEqual({ from: "2026-09-28", to: "2026-10-04", title: "Week commencing 2026-09-28" });
    const r = await withHousehold(H, (tx) => buildReport(tx, { kind: "week", child: { id: childId, name: "Robin" }, ...period! }));
    expect(r.days.map((d) => d.date)).toEqual(["2026-10-02"]);
    const m = r.days[0].lessons.find((l) => l.subject === "maths")!;
    expect(m).toMatchObject({ status: "done", right: 1, total: 2 });
    expect(r.reading.map((b) => b.title)).toEqual(["The Town Musicians"]);
    expect(r.activities.map((a) => a.title)).toEqual(["Judo"]);
    expect(r.evidence).toHaveLength(2); // last week's photo stays out
    expect(r.notes.summary).toBe("Smashed it.");
    expect(r.subjects.find((s) => s.subject === "maths")).toMatchObject({ done: 1, planned: 1 });

    const names = evidenceNames(r.evidence);
    expect([...names.values()]).toEqual(["2026-10-02 Phonics - three sheep.jpg", "2026-10-02 Phonics - three sheep (2).jpg"]);
    const md = reportMarkdown(r, names);
    expect(md).toContain("type: week");
    expect(md).toContain("week_commencing: 2026-09-28");
    expect(md).toContain("Smashed it.");
    expect(md).toContain("![[2026-10-02 Phonics - three sheep.jpg|350]]");
    expect(md).toContain("| Maths | Counting to 10 | Done, 1/2 first go |");
    expect(md).toContain("Judo (60 min)");
  });

  it("never shows another household's records", async () => {
    const r = await withHousehold(OTHER, (tx) => buildReport(tx, { kind: "week", child: { id: childId, name: "Robin" }, from: "2026-09-28", to: "2026-10-04", title: "x" }));
    expect(r.days).toHaveLength(0);
    expect(r.evidence).toHaveLength(0);
    expect(r.reading).toHaveLength(0);
  });
});
