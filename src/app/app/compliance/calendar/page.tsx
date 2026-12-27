import Link from "next/link";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { ActionForm, FormField } from "@/components/forms";
import { Badge, Button, Card, CardTitle, Field, cx, inputStyles, linkStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { addDays } from "@/plan/dates";
import { activeKids } from "@/plan/kids";
import { beforeJoining, calendar, type CalendarItem } from "@/compliance/watch";
import { addItem, completeItem, completeSystem, deleteItem, reopenItem } from "../actions";

const SOURCE = { system: "From your plan", user: "Your reminder", council: "Council", policy: "Policy" } as const;
const long = (d: string) => niceDate(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export default async function CalendarPage(props: PageProps<"/app/compliance/calendar">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const all = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    return (await calendar(tx, today)).filter((i) => i.done || !beforeJoining(i, kids));
  });
  const showDone = sp.done === "1";
  const open = all.filter((i) => !i.done);
  const late = open.filter((i) => i.dueOn < today);
  const upcoming = open.filter((i) => i.dueOn >= today);
  const done = all.filter((i) => i.done).reverse();
  const edit = canEdit(ctx.role);

  const row = (i: CalendarItem) => (
    <li key={i.key} className="flex flex-wrap items-center gap-3 py-2.5">
      <span className={cx("w-36 shrink-0 text-sm tabular-nums", i.dueOn < today && !i.done ? "font-bold text-bad" : "text-muted")}>{long(i.dueOn)}</span>
      <span className="min-w-0 flex-1 basis-52">
        {i.href ? (
          <Link href={i.href} className="inline-flex min-h-11 items-center font-semibold underline decoration-line underline-offset-2 hover:decoration-ink">
            {i.title}
          </Link>
        ) : (
          <span className="font-semibold">{i.title}</span>
        )}
        {i.detail && <span className="block text-sm text-muted">{i.detail}</span>}
      </span>
      <Badge>{SOURCE[i.source]}</Badge>
      {i.recurs && i.recurs !== "none" && <Badge>{i.recurs === "yearly" ? "Every year" : "Every term"}</Badge>}
      {edit && i.source === "user" && i.id && (
        <span className="flex gap-2">
          <form action={i.done ? reopenItem : completeItem}>
            <input type="hidden" name="id" value={i.id} />
            <Button type="submit" variant="secondary" aria-label={`${i.done ? "Reopen" : "Done"}: ${i.title}`}>
              {i.done ? "Reopen" : "Done"}
            </Button>
          </form>
          <ConfirmForm ask="Delete this reminder?" action={deleteItem}>
            <input type="hidden" name="id" value={i.id} />
            <button className="min-h-11 px-2 text-sm text-muted underline" aria-label={`Remove ${i.title}`}>
              Remove
            </button>
          </ConfirmForm>
        </span>
      )}
      {edit && i.source === "system" && !i.done && (
        <form action={completeSystem}>
          <input type="hidden" name="key" value={i.key} />
          <input type="hidden" name="title" value={i.title} />
          <input type="hidden" name="dueOn" value={i.dueOn} />
          <Button type="submit" variant="secondary" aria-label={`Done: ${i.title}`}>
            Done
          </Button>
        </form>
      )}
    </li>
  );

  return (
    <div className="flex flex-col gap-5">
      {late.length > 0 && (
        <Card>
          <CardTitle>Overdue</CardTitle>
          <ul className="flex flex-col divide-y divide-line">{late.map(row)}</ul>
        </Card>
      )}
      <Card>
        <CardTitle>Coming up</CardTitle>
        {upcoming.length === 0 ? <p className="text-muted">Nothing coming up. Once your <Link href="/app/plan/year" className="underline">school year</Link> is set, a reminder to write a short review appears here every half-term (about every six weeks).</p> : <ul className="flex flex-col divide-y divide-line">{upcoming.map(row)}</ul>}
      </Card>
      {edit && (
        <Card>
          <CardTitle>Add a reminder</CardTitle>
          <ActionForm action={addItem} submit="Add reminder" className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
            <FormField label="What" field="title" name="ci-title" hint="e.g. Renew library cards, register with the council">
              <input id="ci-title" name="title" required maxLength={200} className={inputStyles} />
            </FormField>
            <FormField label="Due" field="dueOn" name="ci-due">
              <input id="ci-due" name="dueOn" type="date" required defaultValue={addDays(today, 7)} className={inputStyles} />
            </FormField>
            <Field label="Repeats" name="ci-recurs">
              <select id="ci-recurs" name="recurs" className={inputStyles}>
                <option value="none">No</option>
                <option value="termly">Every term</option>
                <option value="yearly">Every year</option>
              </select>
            </Field>
            <div className="md:col-span-3">
              <Field label="Notes (optional)" name="ci-notes">
                <input id="ci-notes" name="notes" maxLength={1000} className={inputStyles} />
              </Field>
            </div>
          </ActionForm>
        </Card>
      )}
      <Card>
        <CardTitle>Done</CardTitle>
        {done.length === 0 ? (
          <p className="text-muted">Nothing ticked off yet.</p>
        ) : showDone ? (
          <ul className="flex flex-col divide-y divide-line">{done.map(row)}</ul>
        ) : (
          <Link href="/app/compliance/calendar?done=1" className={linkStyles}>
            Show {done.length} done
          </Link>
        )}
      </Card>
    </div>
  );
}
