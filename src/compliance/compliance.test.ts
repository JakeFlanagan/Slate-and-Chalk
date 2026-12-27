import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db";
import { activityLog, children, complianceItems, councilContacts, evidence, organization, policies, reportNotes, schoolYears, terms } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { completeReminder, reopenReminder } from "./reminders";
import { calendar, watchList } from "./watch";
import { wellbeingWeeks } from "./wellbeing";

const H = "compliance-household";
const OTHER = "compliance-other";
let childId = "";

beforeAll(async () => {
  await db.insert(organization).values([
    { id: H, name: "Compliance", slug: "compliance", createdAt: new Date() },
    { id: OTHER, name: "Other", slug: "compliance-other", createdAt: new Date() },
  ]);
  await withHousehold(H, async (tx) => {
    [{ id: childId }] = await tx.insert(children).values({ householdId: H, name: "Robin" }).returning({ id: children.id });
    const [y] = await tx.insert(schoolYears).values({ householdId: H, label: "2026-27", startsOn: "2026-09-01", endsOn: "2027-07-22" }).returning();
    await tx.insert(terms).values([
      { householdId: H, schoolYearId: y.id, name: "Autumn 1", kind: "half_term", startsOn: "2026-09-02", endsOn: "2026-10-23" },
      { householdId: H, schoolYearId: y.id, name: "Half-term", kind: "holiday", startsOn: "2026-10-26", endsOn: "2026-10-30" },
      { householdId: H, schoolYearId: y.id, name: "Autumn 2", kind: "half_term", startsOn: "2026-11-02", endsOn: "2026-12-18" },
    ]);
    await tx.insert(councilContacts).values({ householdId: H, contactOn: "2026-10-01", direction: "in", channel: "letter", summary: "First enquiry", responseDue: "2026-10-10" });
    await tx.insert(policies).values({ householdId: H, slug: "online-safety-policy", title: "Online Safety Policy", bodyMd: "x", adoptedOn: "2025-10-01", reviewOn: "2026-10-01" });
    await tx.insert(complianceItems).values({ householdId: H, title: "Register with the council", kind: "custom", dueOn: "2026-11-30", source: "user" });
  });
});

afterAll(async () => {
  await pool.end();
});

describe("compliance calendar", () => {
  it("brings together half-term reviews, the year end, policy reviews, council replies and reminders", async () => {
    const cal = await withHousehold(H, (tx) => calendar(tx, "2026-10-03"));
    expect(cal.map((c) => [c.dueOn, c.title])).toEqual([
      ["2026-10-01", "Review policy: Online Safety Policy"],
      ["2026-10-10", "Council: First enquiry"],
      ["2026-10-30", "Half-term review: 2026-27 Autumn 1"],
      ["2026-11-30", "Register with the council"],
      ["2026-12-25", "Half-term review: 2026-27 Autumn 2"],
      ["2027-07-20", "End of year: 2026-27"],
    ]);
  });

  it("counts a half-term review as done once it's written", async () => {
    await withHousehold(H, (tx) => tx.insert(reportNotes).values({ householdId: H, childId, kind: "half_term", startsOn: "2026-09-02", sections: { english: "Reading took off." } }));
    const cal = await withHousehold(H, (tx) => calendar(tx, "2026-10-03"));
    expect(cal.find((c) => c.title.includes("Autumn 1"))?.done).toBe(true);
    expect(cal.find((c) => c.title.includes("Autumn 2"))?.done).toBe(false);
  });

  it("puts overdue and soon things first on the watch list, with record-keeping prompts", async () => {
    await withHousehold(H, async (tx) => {
      await tx.insert(evidence).values([1, 2, 3].map((n) => ({ householdId: H, childId, kind: "photo" as const, storageKey: `k/${n}`, mime: "image/jpeg", bytes: 1, takenOn: "2026-09-29" })));
    });
    const w = await withHousehold(H, (tx) => watchList(tx, "2026-10-03", "england"));
    expect(w[0]).toMatchObject({ tone: "bad", text: expect.stringContaining("Online Safety Policy") });
    expect(w.some((x) => x.tone === "warn" && x.text.includes("First enquiry"))).toBe(true);
    expect(w.some((x) => x.text === "Robin: 3 pieces of work saved this week.")).toBe(true);
    expect(w.some((x) => x.text.includes("No clubs or time with friends"))).toBe(true);
    expect(w.some((x) => x.text.startsWith("Children's Wellbeing and Schools Act 2026"))).toBe(true);
  });

  it("doesn't call a half-term late when it ended before the family joined", async () => {
    const late = (joined: string) =>
      withHousehold(H, async (tx) => {
        await tx.update(children).set({ createdAt: new Date(`${joined}T12:00:00Z`) });
        return (await watchList(tx, "2027-01-10", "england")).some((x) => x.tone === "bad" && x.text.includes("Autumn 2"));
      });
    expect(await late("2027-01-09")).toBe(false);
    expect(await late("2026-09-01")).toBe(true);
  });

  it("drops the friends prompt once something social is logged", async () => {
    await withHousehold(H, (tx) => tx.insert(activityLog).values({ householdId: H, childId, happenedOn: "2026-10-01", kind: "social", title: "Park with cousins" }));
    const w = await withHousehold(H, (tx) => watchList(tx, "2026-10-03", "england"));
    expect(w.some((x) => x.text.includes("No clubs or time with friends"))).toBe(false);
  });

  it("shows another household nothing of this one", async () => {
    const cal = await withHousehold(OTHER, (tx) => calendar(tx, "2026-10-03"));
    expect(cal).toEqual([]);
  });
});

describe("wellbeing weeks", () => {
  it("groups check-ins, feelings, minutes and activities by week, newest first", () => {
    const weeks = wellbeingWeeks(
      [
        { date: "2026-09-28", minutes: 50, helps: 2, checkIn: "green", moods: ["green", "amber"], lessons: 3 },
        { date: "2026-10-02", minutes: 120, helps: 1, checkIn: "red", moods: ["green"], lessons: 4 },
        { date: "2026-09-22", minutes: 30, helps: 0, checkIn: null, moods: [], lessons: 1 },
      ],
      [
        { happenedOn: "2026-10-01", kind: "club", minutes: 60 },
        { happenedOn: "2026-09-30", kind: "physical", minutes: 30 },
      ],
      "2026-10-03",
      2,
    );
    expect(weeks).toHaveLength(2);
    expect(weeks[0]).toMatchObject({ week: "2026-09-28", lessonDays: 2, minutes: 170, helps: 3, social: 1, physicalMinutes: 90, moods: { green: 2, amber: 1, red: 0 } });
    expect(weeks[0].checkIns.map((c) => c.mood)).toEqual(["green", "red"]);
    expect(weeks[1]).toMatchObject({ week: "2026-09-21", minutes: 30, lessonDays: 1 });
  });
});

describe("repeating reminders", () => {
  it("ticking off adds the next one, and undoing that takes it away again", async () => {
    const all = () => withHousehold(OTHER, (tx) => tx.select({ title: complianceItems.title, dueOn: complianceItems.dueOn, doneOn: complianceItems.doneOn }).from(complianceItems).orderBy(complianceItems.dueOn));
    const [item] = await withHousehold(OTHER, (tx) => tx.insert(complianceItems).values({ householdId: OTHER, title: "Fire drill", kind: "custom", dueOn: "2028-02-29", recurs: "yearly" }).returning());
    for (let i = 0; i < 2; i++) {
      await withHousehold(OTHER, (tx) => completeReminder(tx, item.id, "2028-02-28"));
      await withHousehold(OTHER, (tx) => completeReminder(tx, item.id, "2028-02-28"));
      expect(await all()).toEqual([
        { title: "Fire drill", dueOn: "2028-02-29", doneOn: "2028-02-28" },
        { title: "Fire drill", dueOn: "2029-02-28", doneOn: null },
      ]);
      await withHousehold(OTHER, (tx) => reopenReminder(tx, item.id));
      expect(await all()).toEqual([{ title: "Fire drill", dueOn: "2028-02-29", doneOn: null }]);
    }
  });
});
