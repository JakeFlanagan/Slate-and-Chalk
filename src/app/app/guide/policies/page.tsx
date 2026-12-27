import Link from "next/link";
import { asc } from "drizzle-orm";
import { policies } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, Card, CardTitle } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { policyTemplates, str } from "@/guide/content";
import { adoptPolicy } from "../actions";

const long = (d: string) => niceDate(d, { day: "numeric", month: "long", year: "numeric" });

export default async function PoliciesPage() {
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const mine = await withHousehold(ctx.householdId, (tx) => tx.select().from(policies).orderBy(asc(policies.title)));
  const templates = policyTemplates(ctx.settings.region);
  const unused = templates.filter((t) => !mine.some((p) => p.slug === t.slug));
  const edit = canEdit(ctx.role);
  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        Nobody can demand policies from a home educator, but having them written down shows your child&apos;s education is planned and thought through, and they make good answers to official questions. Start from a template, fill the gaps, adopt it, then review it once a year.
      </p>
      <Card>
        <CardTitle>Your policies</CardTitle>
        {mine.length === 0 ? (
          <p className="text-muted">None yet. Start from a template below.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {mine.map((p) => {
              const due = p.reviewOn && p.reviewOn <= today;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Link href={`/app/guide/policies/${p.id}`} className="font-semibold underline">
                    {p.title}
                  </Link>
                  {p.adoptedOn ? <Badge tone="good">Adopted {long(p.adoptedOn)}</Badge> : <Badge tone="warn">Draft</Badge>}
                  {p.reviewOn && <Badge tone={due ? "bad" : "neutral"}>{due ? "Review due" : `Review by ${long(p.reviewOn)}`}</Badge>}
                  {p.adoptedOn && <span className="text-xs text-muted">version {p.version}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {unused.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Templates</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {unused.map((t) => (
              <li key={t.slug} className="card flex flex-col gap-2 p-5">
                <span className="font-bold">{str(t.meta.title)}</span>
                <span className="text-sm text-muted">{str(t.meta.summary)}</span>
                {edit && (
                  <form action={adoptPolicy} className="mt-auto pt-1">
                    <input type="hidden" name="slug" value={t.slug} />
                    <Button type="submit" variant="secondary" aria-label={`Start from the ${str(t.meta.title)} template`}>
                      Start from this
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
