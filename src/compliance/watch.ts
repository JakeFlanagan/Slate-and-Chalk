import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { activityLog, complianceItems, councilContacts, evidence, policies, reportNotes } from "@/db/schema";
import type { Tx } from "@/db/tenant";
import { niceDate } from "@/lib/dates";
import { addDays, mondayOf, weekday, type ISODate } from "@/plan/dates";
import { activeKids } from "@/plan/kids";
import { loadYears } from "@/plan/planner";
import { workload } from "@/progress/compute";
import { childEvents } from "@/progress/load";
import { halfTerms } from "@/records/periods";

export type CalendarItem = {
  key: string;
  title: string;
  detail?: string;
  dueOn: ISODate;
  done: boolean;
  source: "system" | "user" | "council" | "policy";
  href?: string;
  id?: string; // compliance item id for user items
  recurs?: string;
};

export type Watch = { tone: "good" | "warn" | "bad" | "neutral"; text: string; href?: string };

export const LAW_WATCH: Record<string, { title: string; status: string; href: string }[]> = {
  england: [
    {
      title: "Children's Wellbeing and Schools Act 2026",
      status: "Law, but the home education parts (registers of children not in school, consent for some children to leave school) hadn't started when we checked on 26 December 2026. Nothing to do for now.",
      href: "/app/guide/law-changes",
    },
  ],
  wales: [
    {
      title: "Children's Wellbeing and Schools Act 2026",
      status: "Law, but the home education parts need Welsh regulations first. We found no start date when we checked on 26 December 2026. Nothing to do for now.",
      href: "/app/guide/law-changes",
    },
  ],
};

export async function calendar(tx: Tx, today: ISODate): Promise<CalendarItem[]> {
  const out: CalendarItem[] = [];
  const kids = await activeKids(tx);
  const years = await loadYears(tx);
  const doneSystem = await tx.select().from(complianceItems).where(eq(complianceItems.source, "system"));
  const doneKey = (key: string) => doneSystem.some((d) => d.kind === key && d.doneOn);

  const notes = kids.length ? await tx.select().from(reportNotes).where(and(eq(reportNotes.kind, "half_term"), inArray(reportNotes.childId, kids.map((k) => k.id)))) : [];
  for (const t of halfTerms(years)) {
    const due = addDays(t.to, 7);
    if (t.to < addDays(today, -400)) continue;
    const written = kids.length > 0 && kids.every((k) => notes.some((n) => n.childId === k.id && n.startsOn === t.from && Object.keys(n.sections).length > 0));
    const key = `review:${t.from}`;
    out.push({
      key,
      title: `Half-term review: ${t.title}`,
      detail: "Write the review and check the law changes page.",
      dueOn: due,
      done: written || doneKey(key),
      source: "system",
      href: `/app/records/reports?kind=half_term&from=${t.from}`,
    });
  }
  for (const y of years) {
    const end = y.endsOn;
    if (end < addDays(today, -400)) continue;
    const due = `${end.slice(0, 4)}-07-20` < end ? `${end.slice(0, 4)}-07-20` : end;
    const key = `annual:${y.label}`;
    out.push({ key, title: `End of year: ${y.label}`, detail: "Annual summary, review policies, update your provision statement.", dueOn: due, done: doneKey(key), source: "system", href: "/app/guide/keeping-records" });
  }
  for (const p of await tx.select().from(policies)) {
    if (!p.reviewOn) continue;
    out.push({ key: `policy:${p.id}`, title: `Review policy: ${p.title}`, dueOn: p.reviewOn, done: false, source: "policy", href: `/app/guide/policies/${p.id}` });
  }
  for (const c of await tx.select().from(councilContacts).where(eq(councilContacts.status, "open"))) {
    if (!c.responseDue) continue;
    out.push({ key: `council:${c.id}`, title: `Council: ${c.summary}`, detail: c.person ?? undefined, dueOn: c.responseDue, done: false, source: "council", href: "/app/compliance/council" });
  }
  for (const i of await tx.select().from(complianceItems).where(eq(complianceItems.source, "user")).orderBy(asc(complianceItems.dueOn))) {
    out.push({ key: `item:${i.id}`, id: i.id, title: i.title, detail: i.notes ?? undefined, dueOn: i.dueOn, done: !!i.doneOn, source: "user", recurs: i.recurs });
  }
  return out.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title));
}

// A half-term that ended before the family started here isn't late.
export function beforeJoining(item: CalendarItem, kids: { createdAt: Date }[]): boolean {
  const joined = kids.map((k) => k.createdAt.toISOString().slice(0, 10)).sort()[0];
  return item.key.startsWith("review:") && (!joined || item.dueOn < joined);
}

export async function watchList(tx: Tx, today: ISODate, region: string): Promise<Watch[]> {
  const out: Watch[] = [];
  const cal = await calendar(tx, today);
  const soon = addDays(today, 14);
  const kids = await activeKids(tx);
  for (const c of cal.filter((c) => !c.done && c.dueOn <= soon && !beforeJoining(c, kids))) {
    const late = c.dueOn < today;
    out.push({ tone: late ? "bad" : "warn", text: `${c.title}: ${late ? "was due" : "due"} ${c.dueOn === today ? "today" : niceDate(c.dueOn, { day: "numeric", month: "long" })}`, href: c.href ?? "/app/compliance/calendar" });
  }

  const monday = mondayOf(today);
  for (const k of kids) {
    const n = (await tx.select({ id: evidence.id }).from(evidence).where(and(eq(evidence.childId, k.id), gte(evidence.takenOn, monday), lte(evidence.takenOn, today)))).length;
    if (n >= 3) out.push({ tone: "good", text: `${k.name}: ${n} pieces of work saved this week.`, href: "/app/records" });
    else if (weekday(today) >= 3) out.push({ tone: "neutral", text: `${k.name}: ${n} ${n === 1 ? "piece" : "pieces"} of work saved this week. Aim for three, from different subjects.`, href: "/app/records" });

    const redCount = workload(await childEvents(tx, k.id, addDays(today, -14))).filter((d) => d.checkIn === "red").length;
    if (redCount >= 2) out.push({ tone: "neutral", text: `${k.name} had ${redCount} "not great" mornings in the last two weeks. Worth a lighter day or a chat?`, href: "/app/compliance/wellbeing" });

    const social = await tx
      .select({ id: activityLog.id })
      .from(activityLog)
      .where(and(eq(activityLog.childId, k.id), inArray(activityLog.kind, ["social", "club"]), gte(activityLog.happenedOn, addDays(today, -28))));
    if (social.length === 0) out.push({ tone: "neutral", text: `No clubs or time with friends logged for ${k.name} in four weeks.`, href: "/app/records/activities" });
  }

  if ((await tx.select({ id: policies.id }).from(policies).limit(1)).length === 0) out.push({ tone: "neutral", text: "No family policies written yet, like how you keep your child safe online. The templates take a few minutes each.", href: "/app/guide/policies" });
  for (const l of LAW_WATCH[region] ?? []) out.push({ tone: "neutral", text: `${l.title}: ${l.status}`, href: l.href });

  const rank = { bad: 0, warn: 1, neutral: 2, good: 3 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
