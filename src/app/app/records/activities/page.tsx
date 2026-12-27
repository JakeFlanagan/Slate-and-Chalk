import { desc, eq } from "drizzle-orm";
import { activityLog } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { ActionForm, FormField } from "@/components/forms";
import { Badge, Card, CardTitle, Field, NoChild, Notice, inputStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { addDays } from "@/plan/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { ACTIVITY_KINDS } from "@/records/kinds";
import { addActivity, deleteActivity } from "../actions";

export default async function ActivitiesPage(props: PageProps<"/app/records/activities">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    return { kids, child, rows: await tx.select().from(activityLog).where(eq(activityLog.childId, child.id)).orderBy(desc(activityLog.happenedOn), desc(activityLog.createdAt)) };
  });
  if (!data) return <NoChild />;
  const { kids, child, rows } = data;
  const edit = canEdit(ctx.role);
  const recent = rows.filter((r) => r.happenedOn > addDays(today, -28));
  const totals = Object.keys(ACTIVITY_KINDS).map((k) => ({ k: k as keyof typeof ACTIVITY_KINDS, n: recent.filter((r) => r.kind === k).length, min: recent.filter((r) => r.kind === k).reduce((a, r) => a + (r.minutes ?? 0), 0) }));
  return (
    <div className="flex flex-col gap-6">
      <ChildPicker kids={kids} current={child.id} base="/app/records/activities" />
      <Card>
        <CardTitle>Last four weeks</CardTitle>
        <ul className="flex flex-wrap gap-4 text-sm">
          {totals.map((t) => (
            <li key={t.k}>
              <span className="font-bold">{ACTIVITY_KINDS[t.k]}</span>: {t.n}
              {t.min ? ` (${Math.round((t.min / 60) * 10) / 10} hours)` : ""}
            </li>
          ))}
        </ul>
        {totals.find((t) => t.k === "social")!.n === 0 && <p className="mt-3 text-sm text-muted">Nothing social logged lately. Councils often ask about time with other children, so note down playdates and groups here.</p>}
      </Card>
      {edit && (
        <Card>
          <CardTitle>Add a trip, club or playdate</CardTitle>
          <ActionForm action={addActivity} submit="Add to log" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="childId" value={child.id} />
            <FormField label="What" field="title" name="al-title" hint="e.g. Judo, museum trip, park with cousins">
              <input id="al-title" name="title" required maxLength={200} className={inputStyles} />
            </FormField>
            <Field label="Kind" name="al-kind">
              <select id="al-kind" name="kind" className={inputStyles}>
                {Object.entries(ACTIVITY_KINDS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <FormField label="Date" field="happenedOn" name="al-date">
              <input id="al-date" name="happenedOn" type="date" required defaultValue={today} className={inputStyles} />
            </FormField>
            <Field label="Minutes (optional)" name="al-min">
              <input id="al-min" name="minutes" type="number" min={0} max={1440} className={inputStyles} />
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes (optional)" name="al-notes">
                <textarea id="al-notes" name="notes" rows={2} maxLength={1000} className={inputStyles} />
              </Field>
            </div>
          </ActionForm>
        </Card>
      )}
      {rows.length === 0 && <Notice>Nothing added yet. Swimming, the library, a walk with friends: it all shows a full education.</Notice>}
      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-baseline gap-3 !p-3 text-sm">
              <span className="w-28 shrink-0 text-muted">{niceDate(r.happenedOn, { weekday: "short", day: "numeric", month: "short" })}</span>
              <span className="font-semibold">{r.title}</span>
              <Badge>{ACTIVITY_KINDS[r.kind]}</Badge>
              {r.minutes ? <span className="text-muted">{r.minutes} min</span> : null}
              {r.notes && <span className="basis-full pl-31 text-muted md:basis-auto md:pl-0">{r.notes}</span>}
              {edit && (
                <ConfirmForm ask="Delete this entry?" action={deleteActivity} className="ml-auto">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="inline-flex min-h-11 items-center text-muted underline" aria-label={`Remove ${r.title}`}>
                    Remove
                  </button>
                </ConfirmForm>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
