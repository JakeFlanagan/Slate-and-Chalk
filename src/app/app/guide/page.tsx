import Link from "next/link";
import { Card } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { guidePages, str } from "@/guide/content";
import { DISCLAIMER } from "@/guide/regions";

export default async function GuideIndex() {
  const ctx = await requireHousehold();
  const region = ctx.settings.region;
  const pages = guidePages(region);
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-3xl text-muted">
        For families in {regionName(region)}. Change your region in{" "}
        <Link className="underline" href="/app/settings">
          Settings
        </Link>
        ; the law follows where your child lives.
      </p>
      <ul className="grid gap-3 md:grid-cols-2">
          {pages.map((p) => (
            <li key={p.slug}>
              <Link href={`/app/guide/${p.slug}`} className="card flex h-full flex-col gap-1.5 p-5 hover:outline hover:outline-2 hover:outline-line">
                <span className="text-lg font-bold">{str(p.meta.title)}</span>
                <span className="text-sm text-muted">{str(p.meta.summary)}</span>
                {p.meta.last_reviewed && <span className="mt-auto pt-2 text-xs text-muted">Checked {niceDate(str(p.meta.last_reviewed), { day: "numeric", month: "long", year: "numeric" })}</span>}
              </Link>
            </li>
          ))}
      </ul>
      <Card className="text-sm text-muted">{DISCLAIMER}</Card>
    </div>
  );
}
