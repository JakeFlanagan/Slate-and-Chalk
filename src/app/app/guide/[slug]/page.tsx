import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { guidePage, guidePages, renderMarkdown, sources, str } from "@/guide/content";
import { DISCLAIMER } from "@/guide/regions";

export default async function GuidePage(props: PageProps<"/app/guide/[slug]">) {
  const { slug } = await props.params;
  const ctx = await requireHousehold();
  const page = guidePage(ctx.settings.region, slug);
  if (!page) notFound();
  const all = guidePages(ctx.settings.region);
  const i = all.findIndex((p) => p.slug === slug);
  const refs = sources(page);
  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/guide" className="text-sm font-semibold underline print:hidden">
        All guide pages
      </Link>
      <article className="card p-6 sm:p-8">
        <p className="text-sm font-semibold text-muted">
          {regionName(ctx.settings.region)}
          {page.meta.last_reviewed && ` · checked ${niceDate(str(page.meta.last_reviewed), { day: "numeric", month: "long", year: "numeric" })}`}
        </p>
        <h2 className="mb-4 mt-1 text-3xl font-bold">{str(page.meta.title)}</h2>
        <div className="prose-doc" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body) }} />
        {refs.length > 0 && (
          <section className="prose-doc mt-8 border-t-2 border-line pt-4 text-sm">
            <h3 className="!mt-0">Sources</h3>
            <ul>
              {refs.map((s) => (
                <li key={s.title}>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
      <Card className="text-sm text-muted">{DISCLAIMER}</Card>
      <nav className="flex justify-between gap-3 text-sm font-semibold print:hidden" aria-label="More guide pages">
        {i > 0 ? <Link href={`/app/guide/${all[i - 1].slug}`}>← {str(all[i - 1].meta.title)}</Link> : <span />}
        {i < all.length - 1 && <Link href={`/app/guide/${all[i + 1].slug}`}>{str(all[i + 1].meta.title)} →</Link>}
      </nav>
    </div>
  );
}
