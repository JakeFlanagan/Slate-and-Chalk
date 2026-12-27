import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { policies } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Button, Card, Field, inputStyles, inlineInputStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { markGaps, renderMarkdown } from "@/guide/content";
import { deletePolicy, savePolicy } from "../../actions";
import { MarkdownEditor } from "../../editor";
import { PrintButton } from "../../print-button";

const long = (d: string) => niceDate(d, { day: "numeric", month: "long", year: "numeric" });

export default async function PolicyPage(props: PageProps<"/app/guide/policies/[id]">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireHousehold();
  const [p] = await withHousehold(ctx.householdId, (tx) => tx.select().from(policies).where(eq(policies.id, id)));
  if (!p) notFound();
  const edit = canEdit(ctx.role);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Link href="/app/guide/policies" className="text-sm font-semibold underline">
          All policies
        </Link>
        <span className="ml-auto" />
        <PrintButton />
      </div>
      <article className="card p-6 sm:p-8" aria-label="Policy">
        <h2 className="text-3xl font-bold">{p.title}</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          {ctx.household?.name}
          {p.adoptedOn ? ` · adopted ${long(p.adoptedOn)} · version ${p.version}` : " · draft"}
          {p.reviewOn ? ` · next review ${long(p.reviewOn)}` : ""}
        </p>
        <div className="prose-doc" dangerouslySetInnerHTML={{ __html: markGaps(renderMarkdown(p.bodyMd)) }} />
      </article>
      {edit && (
        <Card className="print:hidden">
          <form action={savePolicy} className="flex flex-col gap-4">
            <input type="hidden" name="id" value={p.id} />
            <Field label="Title" name="p-title">
              <input id="p-title" name="title" defaultValue={p.title} required maxLength={200} className={inputStyles} />
            </Field>
            <MarkdownEditor name="bodyMd" initial={p.bodyMd} label="Policy text" />
            <Field label="Review by" name="p-review" hint="Usually a year after adopting. It shows on the Compliance calendar.">
              <input id="p-review" name="reviewOn" type="date" defaultValue={p.reviewOn ?? ""} className={inlineInputStyles} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" name="intent" value="save" variant="secondary">
                Save
              </Button>
              <Button type="submit" name="intent" value="adopt">
                {p.adoptedOn ? "Save as reviewed today" : "Adopt today"}
              </Button>
            </div>
          </form>
          <ConfirmForm ask="Delete this policy?" action={deletePolicy} className="mt-6 border-t-2 border-line pt-4">
            <input type="hidden" name="id" value={p.id} />
            <Button type="submit" variant="ghost" className="text-bad">
              Delete this policy
            </Button>
          </ConfirmForm>
        </Card>
      )}
    </div>
  );
}
