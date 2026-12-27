import { desc, eq } from "drizzle-orm";
import { readingLog } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { ActionForm, FormField } from "@/components/forms";
import { Card, CardTitle, Field, NoChild, Notice, inputStyles, plural } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids, pickChild } from "@/plan/kids";
import { READING_MODES as MODES } from "@/records/kinds";
import { addReading, deleteReading } from "../actions";

export default async function ReadingPage(props: PageProps<"/app/records/reading">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    return { kids, child, rows: await tx.select().from(readingLog).where(eq(readingLog.childId, child.id)).orderBy(desc(readingLog.readOn), desc(readingLog.createdAt)) };
  });
  if (!data) return <NoChild />;
  const { kids, child, rows } = data;
  const edit = canEdit(ctx.role);
  const books = new Set(rows.map((r) => r.title.toLowerCase())).size;
  return (
    <div className="flex flex-col gap-6">
      <ChildPicker kids={kids} current={child.id} base="/app/records/reading" />
      {edit && (
        <Card>
          <CardTitle>Add a book</CardTitle>
          <p className="mb-4 text-sm text-muted">Any book counts: bedtime stories, comics, library books, or a page they read to you.</p>
          <ActionForm action={addReading} submit="Add to reading log" className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="childId" value={child.id} />
            <FormField label="Title" field="title" name="rl-title">
              <input id="rl-title" name="title" required maxLength={200} className={inputStyles} />
            </FormField>
            <Field label="Author (optional)" name="rl-author">
              <input id="rl-author" name="author" maxLength={120} className={inputStyles} />
            </Field>
            <FormField label="Date" field="readOn" name="rl-date">
              <input id="rl-date" name="readOn" type="date" required defaultValue={todayIn(ctx.settings.timezone)} className={inputStyles} />
            </FormField>
            <Field label="Who read" name="rl-mode">
              <select id="rl-mode" name="mode" className={inputStyles} defaultValue="together">
                {Object.entries(MODES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Notes (optional)" name="rl-notes" hint="What they liked, words they found tricky, what they retold.">
                <textarea id="rl-notes" name="notes" rows={2} maxLength={1000} className={inputStyles} />
              </Field>
            </div>
          </ActionForm>
        </Card>
      )}
      {rows.length === 0 ? (
        <Notice>Nothing in the reading log yet. Add the last book you shared. Over time this shows how much reading {child.name} does.</Notice>
      ) : (
        <p className="text-sm text-muted">
          {plural(rows.length, "entry", "entries")}, {plural(books, "different book")}.
        </p>
      )}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Book</th>
                <th className="py-2 pr-4">Who read</th>
                <th className="py-2 pr-4">Notes</th>
                {edit && <th className="py-2" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="whitespace-nowrap py-2 pr-4">{niceDate(r.readOn, { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td className="py-2 pr-4">
                    <span className="font-semibold">{r.title}</span>
                    {r.author && <span className="text-muted"> · {r.author}</span>}
                  </td>
                  <td className="py-2 pr-4">{MODES[r.mode]}</td>
                  <td className="py-2 pr-4">{r.notes}</td>
                  {edit && (
                    <td className="py-2">
                      <ConfirmForm ask="Delete this entry?" action={deleteReading}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="inline-flex min-h-11 items-center text-sm text-muted underline" aria-label={`Remove ${r.title}`}>
                          Remove
                        </button>
                      </ConfirmForm>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
