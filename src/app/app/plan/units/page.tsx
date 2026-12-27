import Link from "next/link";
import { Badge, Card, CardTitle, EmptyState, plural } from "@/components/ui";
import { SUBJECT_COLOURS as SUBJECT_COLOUR } from "@/activities/subjects";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { SUBJECT_LABEL } from "@/plan/planner";
import { unitsOverview } from "@/plan/units";
import { NewUnitForm } from "./forms";

export default async function UnitsPage() {
  const ctx = await requireHousehold();
  const list = await withHousehold(ctx.householdId, (tx) => unitsOverview(tx));
  const d = (x?: string) => (x ? niceDate(x, { day: "numeric", month: "short" }) : "");
  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        A unit is a set of lessons on one topic, like &quot;Toys past and present&quot;. Choose a start date and the app puts the lessons on your timetable
        in order, one after another.
      </p>
      {list.length === 0 ? (
        <EmptyState title="No units yet">
          <p>
            {canEdit(ctx.role) ? "Name your first topic below, then add lessons to it. " : ""}Four to six lessons is a good size. You don&apos;t need units for one-off lessons.
          </p>
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((u) => (
            <li key={u.id}>
              <Link href={`/app/plan/units/${u.id}`} className="card flex h-full flex-col gap-2 p-4 hover:outline hover:outline-2 hover:outline-line" style={{ borderLeft: `6px solid ${SUBJECT_COLOUR[u.subject] ?? SUBJECT_COLOUR.other}` }}>
                <span className="text-sm font-semibold text-muted">{SUBJECT_LABEL[u.subject]}</span>
                <span className="text-lg font-bold">{u.title}</span>
                <span className="text-sm text-muted">{plural(u.lessonCount, "lesson")}</span>
                <span className="flex flex-wrap gap-2">
                  {u.assignments.length === 0 && <Badge>No start date yet</Badge>}
                  {u.assignments.map((a) => (
                    <Badge key={a.id} tone={a.planned === 0 && (a.done ?? 0) > 0 ? "good" : "neutral"}>
                      {a.childName}: {a.done ?? 0} of {(a.done ?? 0) + (a.planned ?? 0)} done
                      {a.last ? `, ends ${d(a.last)}` : ""}
                    </Badge>
                  ))}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canEdit(ctx.role) && (
        <Card>
          <CardTitle>Start a new unit</CardTitle>
          <NewUnitForm />
        </Card>
      )}
    </div>
  );
}
