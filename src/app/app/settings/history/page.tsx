import { desc, inArray } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, user } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Card, CardTitle } from "@/components/ui";
import { requireHousehold } from "@/lib/context";

export const metadata = { title: "Changes" };

const LABEL: Record<string, string> = {
  "activity.add": "logged a trip, club or activity",
  "activity.delete": "deleted a trip, club or activity",
  "child.added": "added a child",
  "child.archived": "archived a child",
  "child.restored": "restored a child",
  "child.updated": "changed a child's details",
  "council.add": "logged contact with the council",
  "council.delete": "deleted a contact with the council",
  "curriculum.imported": "imported a curriculum",
  "day.skipped": "took a day off the plan",
  "day.teacher": "changed who's teaching a day",
  "day.unskipped": "put a day back in the plan",
  "device.code_created": "made a code to pair a screen",
  "device.paired": "A screen was paired",
  "device.revoked": "unpaired a screen",
  "evidence.add": "added evidence",
  "evidence.delete": "deleted evidence",
  "household.created": "set up the household",
  "household.updated": "changed the household's settings",
  "lesson.created": "made a lesson",
  "lesson.deleted": "deleted a lesson",
  "lesson.planned": "put a lesson on a day",
  "lesson.saved": "changed a lesson",
  "letter.delete": "deleted a letter",
  "letter.save": "changed a letter",
  "letter.sent": "marked a letter as sent",
  "letter.start": "started a letter",
  "member.invited": "invited someone",
  "member.joined": "joined the household",
  "member.removed": "removed someone",
  "member.role": "changed someone's role",
  "objective.status": "marked a curriculum objective",
  "pack.imported": "imported lessons",
  "plan.removed": "took out a plan",
  "plan.pushed_along": "moved missed lessons to later days",
  "policy.adopt": "adopted a policy",
  "policy.delete": "deleted a policy",
  "policy.save": "changed a policy",
  "policy.start": "started a policy",
  "reading.add": "logged some reading",
  "reading.delete": "deleted a reading log entry",
  "reminder.delete": "deleted a reminder",
  "report.notes": "wrote notes on a report",
  "unit.assigned": "planned in a unit",
  "year.updated": "changed the school year",
};

export default async function HistoryPage() {
  const ctx = await requireHousehold();
  const rows = await withHousehold(ctx.householdId, (tx) => tx.select().from(auditLog).orderBy(desc(auditLog.id)).limit(200));
  const ids = [...new Set(rows.flatMap((r) => (r.actorUserId ? [r.actorUserId] : [])))];
  const names = new Map((ids.length ? await db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, ids)) : []).map((u) => [u.id, u.name]));
  const when = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: ctx.settings.timezone });
  return (
    <Card>
      <CardTitle>Recent changes</CardTitle>
      <ul className="flex flex-col divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
            <span>
              {r.actorUserId && <strong>{r.actorUserId === ctx.user.id ? "You" : (names.get(r.actorUserId) ?? "Someone who has left")} </strong>}
              {LABEL[r.action] ?? r.action}
            </span>
            <time dateTime={r.createdAt.toISOString()} className="text-sm text-muted">
              {when(r.createdAt)}
            </time>
          </li>
        ))}
      </ul>
    </Card>
  );
}
