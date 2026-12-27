import Link from "next/link";
import { withHousehold } from "@/db/tenant";
import { Badge, Card, Notice, chipStyles, cx, linkStyles } from "@/components/ui";
import { subjectColour, subjectName } from "@/activities/subjects";
import { curriculumForChild, curriculumObjectives, listCurricula, stageName } from "@/curriculum/store";
import { requireHousehold } from "@/lib/context";
import { activeKids } from "@/plan/kids";
import { canEdit } from "@/lib/roles";

export default async function CurriculumLibrary(props: PageProps<"/app/library">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const all = await listCurricula(tx);
    const [child] = await activeKids(tx);
    const cur =
      all.find((c) => c.id === sp.curriculum) ??
      (child && (await curriculumForChild(tx, child, ctx.settings.region))) ??
      all.find((c) => c.householdId === null && c.region === ctx.settings.region) ??
      all[0];
    return { all, cur, objs: cur ? await curriculumObjectives(tx, cur.id) : [] };
  });
  if (!data.cur) return <Notice>There are no curriculum goals here yet.</Notice>;
  const { all, cur, objs } = data;
  const editable = canEdit(ctx.role);
  const subjects = [...new Set(objs.map((o) => o.subject))];
  const subject = typeof sp.subject === "string" && subjects.includes(sp.subject) ? sp.subject : subjects[0];
  const stages = [...new Set(objs.map((o) => o.stage))];
  const stage = sp.stage === "all" ? null : typeof sp.stage === "string" && stages.includes(sp.stage) ? sp.stage : stages.length >= 4 && cur.region !== "england" ? stages[0] : null;
  const shown = objs.filter((o) => o.subject === subject && (!stage || o.stage === stage));
  const groups = [...new Set(shown.map((o) => `${o.stage}|${o.strand ?? ""}`))];
  const base = `/app/library?curriculum=${cur.id}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="max-w-3xl">
        <p className="text-muted">
          What schools teach, in order. You don&apos;t have to follow it. Use it for ideas: find a goal and make a lesson for it. To tick goals off, use the{" "}
          <Link href="/app/progress/curriculum" className="underline">
            curriculum tracker
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-xl font-bold">{cur.name}</h2>
        <details>
          <summary className="py-2.5 font-semibold">See a different curriculum</summary>
          <div className="flex flex-wrap gap-2 pt-1">
            {all.map((c) => (
              <Link key={c.id} href={`/app/library?curriculum=${c.id}`} aria-current={c.id === cur.id ? "true" : undefined} className={chipStyles(c.id === cur.id)}>
                {c.name}
                {c.householdId !== null && <span className="text-xs">(yours)</span>}
              </Link>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            Have your own list of goals? Load it as a file under{" "}
            <Link href="/app/plan/import" className="underline">
              Plan, Import
            </Link>
            . Only your household sees it.
          </p>
        </details>
      </div>
      <nav aria-label="Subjects" className="flex flex-wrap gap-2">
        {subjects.map((s) => (
          <Link
            key={s}
            href={`${base}&subject=${s}`}
            aria-current={s === subject ? "true" : undefined}
            className={chipStyles(s === subject)}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: subjectColour(s) }} />
            {subjectName(s)}
          </Link>
        ))}
      </nav>
      {stages.length > 1 && (
        <nav aria-label="Stages" className="flex flex-wrap gap-2">
          {[null, ...stages].map((st) => (
            <Link
              key={st ?? "all"}
              href={`${base}&subject=${subject}&stage=${encodeURIComponent(st ?? "all")}`}
              aria-current={st === stage ? "true" : undefined}
              className={chipStyles(st === stage)}
            >
              {st ? stageName(st) : "All years"}
            </Link>
          ))}
        </nav>
      )}
      {groups.map((g) => {
        const [group, strand] = g.split("|");
        return (
          <Card key={g}>
            <h2 className="mb-3 text-lg font-bold">
              {strand || subjectName(subject)} <span className="font-normal text-muted">· {stageName(group)}</span>
            </h2>
            <ol className="flex flex-col gap-2">
              {shown
                .filter((o) => o.stage === group && (o.strand ?? "") === strand)
                .map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-3 border-t border-line pt-2 first:border-0 first:pt-0">
                    <span className="min-w-0 flex-1 basis-56">
                      {o.text} {!o.statutory && <Badge>optional, even in schools</Badge>}
                      <span className="block text-xs tabular-nums text-muted">{o.code}</span>
                    </span>
                    {editable && (
                      <Link
                        href={`/app/library/lessons/new?objective=${encodeURIComponent(o.code)}&subject=${encodeURIComponent(o.subject)}`}
                        aria-label={`Make a lesson: ${o.text}`}
                        className={cx(linkStyles, "shrink-0 text-sm")}
                      >
                        Make a lesson
                      </Link>
                    )}
                  </li>
                ))}
            </ol>
          </Card>
        );
      })}
      {cur.licence && <p className="text-xs text-muted">{cur.licence}</p>}
    </div>
  );
}
