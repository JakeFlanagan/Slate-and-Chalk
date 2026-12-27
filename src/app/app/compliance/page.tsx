import Link from "next/link";
import { withHousehold } from "@/db/tenant";
import { Card, CardTitle } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { LAW_WATCH, watchList } from "@/compliance/watch";
import { WatchList } from "@/compliance/watch-list";

export default async function KeepAnEyeOn() {
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const items = await withHousehold(ctx.householdId, (tx) => watchList(tx, today, ctx.settings.region));
  const law = LAW_WATCH[ctx.settings.region] ?? [];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card>
        <CardTitle>Keep an eye on</CardTitle>
        <WatchList items={items.filter((i) => !law.some((l) => i.text.startsWith(l.title)))} />
      </Card>
      <aside className="flex flex-col gap-5">
        <Card>
          <CardTitle>Law watch: {regionName(ctx.settings.region)}</CardTitle>
          {law.length === 0 ? (
            <p className="text-sm text-muted">No changes being tracked for your region yet.</p>
          ) : (
            <ul className="flex flex-col gap-3 text-sm">
              {law.map((l) => (
                <li key={l.title}>
                  <Link href={l.href} className="font-semibold underline">
                    {l.title}
                  </Link>
                  <p className="text-muted">{l.status}</p>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm">
            <Link href="/app/compliance/rules" className="font-semibold underline">
              See the rules for your children
            </Link>
          </p>
        </Card>
        <Card className="text-sm text-muted">
          None of this is a legal requirement. It&apos;s the routine that keeps a clear, dated record, so you can answer the council quickly if they ask. See{" "}
          <Link href="/app/guide/keeping-records" className="underline">
            Keeping records
          </Link>
          .
        </Card>
      </aside>
    </div>
  );
}
