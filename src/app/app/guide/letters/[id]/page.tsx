import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { letters } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Badge, Button, Card, Field, inputStyles, inlineInputStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { COUNCIL_LETTERS, letterTemplate, markGaps, renderMarkdown, str } from "@/guide/content";
import { deleteLetter, saveLetter } from "../../actions";
import { MarkdownEditor } from "../../editor";
import { CopyButton, PrintButton } from "../../print-button";

export default async function LetterPage(props: PageProps<"/app/guide/letters/[id]">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireHousehold();
  const [l] = await withHousehold(ctx.householdId, (tx) => tx.select().from(letters).where(eq(letters.id, id)));
  if (!l) notFound();
  const edit = canEdit(ctx.role);
  const t = letterTemplate(ctx.settings.region, l.templateSlug);
  const plain = l.bodyMd.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/gm, "");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link href="/app/guide/letters" className="text-sm font-semibold underline">
          All letters
        </Link>
        {l.status === "sent" ? <Badge tone="good">Sent {l.sentOn ? niceDate(l.sentOn, { day: "numeric", month: "long", year: "numeric" }) : ""}</Badge> : <Badge tone="warn">Draft</Badge>}
        <span className="ml-auto" />
        <CopyButton text={plain} />
        <PrintButton />
      </div>
      {t && <p className="text-sm text-muted print:hidden">{str(t.meta.summary)}</p>}
      <article className="card p-6 sm:p-10" aria-label="Letter">
        <div className="prose-doc" dangerouslySetInnerHTML={{ __html: markGaps(renderMarkdown(l.bodyMd.replace(/\n(?!\n)/g, "  \n"))) }} />
      </article>
      {edit && (
        <Card className="print:hidden">
          <form action={saveLetter} className="flex flex-col gap-4">
            <input type="hidden" name="id" value={l.id} />
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title (for your list)" name="l-title">
                <input id="l-title" name="title" defaultValue={l.title} required maxLength={200} className={inputStyles} />
              </Field>
              <Field label="To" name="l-recipient">
                <input id="l-recipient" name="recipient" defaultValue={l.recipient ?? ""} maxLength={300} className={inputStyles} />
              </Field>
            </div>
            <MarkdownEditor name="bodyMd" initial={l.bodyMd} label="Letter" />
            <div className="flex flex-wrap items-end gap-3">
              <Button type="submit" name="intent" value="save" variant="secondary">
                Save draft
              </Button>
              <Field label="Sent on" name="l-sent">
                <input id="l-sent" name="sentOn" type="date" defaultValue={l.sentOn ?? todayIn(ctx.settings.timezone)} className={inlineInputStyles} />
              </Field>
              {COUNCIL_LETTERS.has(l.templateSlug) && (
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" name="logIt" defaultChecked className="h-5 w-5" /> Add to the council log
                </label>
              )}
              <Button type="submit" name="intent" value="sent">
                Save and mark as sent
              </Button>
            </div>
          </form>
          <ConfirmForm ask="Delete this letter?" action={deleteLetter} className="mt-6 border-t-2 border-line pt-4">
            <input type="hidden" name="id" value={l.id} />
            <Button type="submit" variant="ghost" className="text-bad">
              Delete this letter
            </Button>
          </ConfirmForm>
        </Card>
      )}
    </div>
  );
}
