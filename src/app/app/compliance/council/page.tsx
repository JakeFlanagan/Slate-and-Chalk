import { desc } from "drizzle-orm";
import { councilContacts } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { ActionForm, FormField } from "@/components/forms";
import { Badge, Card, CardTitle, Field, Notice, cx, inputStyles, linkStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { addContact, deleteContact, setContactStatus } from "../actions";

const CHANNELS = { email: "Email", letter: "Letter", phone: "Phone call", visit: "Home visit", meeting: "Meeting", other: "Other" } as const;
const long = (d: string) => niceDate(d, { day: "numeric", month: "short", year: "numeric" });

export default async function CouncilLog() {
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const rows = await withHousehold(ctx.householdId, (tx) => tx.select().from(councilContacts).orderBy(desc(councilContacts.contactOn), desc(councilContacts.createdAt)));
  const edit = canEdit(ctx.role);
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-muted">
        Every contact with {ctx.settings.localAuthority ?? "the council"}, both ways. Log phone calls and visits too, and follow them up in writing. A reply date puts it on the calendar.
      </p>
      {edit && (
        <Card>
          <CardTitle>Add a letter, email, call or visit</CardTitle>
          <ActionForm action={addContact} submit="Add to log" className="grid gap-4 md:grid-cols-4">
            <FormField label="Date" field="contactOn" name="cc-date">
              <input id="cc-date" name="contactOn" type="date" required defaultValue={today} className={inputStyles} />
            </FormField>
            <Field label="Which way" name="cc-dir">
              <select id="cc-dir" name="direction" className={inputStyles}>
                <option value="in">From the council</option>
                <option value="out">From us</option>
              </select>
            </Field>
            <Field label="How" name="cc-channel">
              <select id="cc-channel" name="channel" className={inputStyles}>
                {Object.entries(CHANNELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Who" name="cc-person">
              <input id="cc-person" name="person" maxLength={200} placeholder="Name and role" className={inputStyles} />
            </Field>
            <div className="md:col-span-3">
              <FormField label="What was said or asked" field="summary" name="cc-summary">
                <textarea id="cc-summary" name="summary" required rows={2} maxLength={2000} className={inputStyles} />
              </FormField>
            </div>
            <FormField label="Reply needed by" field="responseDue" name="cc-due" hint="Leave empty if nothing's needed.">
              <input id="cc-due" name="responseDue" type="date" className={inputStyles} />
            </FormField>
          </ActionForm>
        </Card>
      )}
      {rows.length === 0 ? (
        <Notice>Nothing logged yet. If the council never gets in touch, this page stays empty and that&apos;s fine.</Notice>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((c) => {
            const late = c.status === "open" && c.responseDue && c.responseDue < today;
            return (
              <li key={c.id} className="card flex flex-col gap-1.5 p-4">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{long(c.contactOn)}</span>
                  <Badge>{c.direction === "in" ? "From the council" : "From us"}</Badge>
                  <Badge>{CHANNELS[c.channel]}</Badge>
                  {c.person && <span className="text-muted">{c.person}</span>}
                  {c.status === "open" && c.responseDue && <Badge tone={late ? "bad" : "warn"}>{late ? "Reply overdue" : `Reply by ${long(c.responseDue)}`}</Badge>}
                  {c.status === "closed" && c.responseDue && <Badge tone="good">Dealt with</Badge>}
                </p>
                <p className="whitespace-pre-wrap">{c.summary}</p>
                {edit && (
                  <div className="flex flex-wrap gap-3 text-sm">
                    {c.responseDue && (
                      <form action={setContactStatus}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="status" value={c.status === "open" ? "closed" : "open"} />
                        <button className={linkStyles}>{c.status === "open" ? "Mark dealt with" : "Reopen"}</button>
                      </form>
                    )}
                    <ConfirmForm ask="Delete this contact from the log?" action={deleteContact}>
                      <input type="hidden" name="id" value={c.id} />
                      <button className={cx(linkStyles, "!font-normal text-muted")}>Remove</button>
                    </ConfirmForm>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
