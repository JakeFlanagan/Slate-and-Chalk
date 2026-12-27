import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { days, lessons, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, NoChild, PageTitle, cx, linkStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { KEY_STAGE_NAME, LEGAL_NOTE, TIERS, keyStageOf, subjectRule } from "@/activities/requirements";
import { SUBJECT_IDS, subjectColour, subjectName } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { regionName } from "@/lib/regions";
import { activeKids, pickChild } from "@/plan/kids";

const MEANS: Record<string, string> = {
  phonics: "Learning which letters make which sounds, to read and spell.",
  re: "Religious education.",
  pe: "Physical education: sport, dance, swimming, being active.",
  pshe: "Personal, social and health education: feelings, friendships, staying safe.",
};

export const metadata = { title: "Subjects" };

export default async function SubjectsPage(props: PageProps<"/app/subjects">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const rows = await tx
      .select({ subject: lessons.subject, also: lessons.alsoSubjects, status: scheduledLessons.status, date: days.date })
      .from(scheduledLessons)
      .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
      .innerJoin(days, eq(days.id, scheduledLessons.dayId))
      .where(eq(scheduledLessons.childId, child.id))
      .orderBy(asc(days.date));
    return { kids, child, rows };
  });
  if (!data) return <NoChild />;
  const ks = keyStageOf(data.child, undefined, ctx.settings.region);
  const region = ctx.settings.region;

  return (
    <>
      <PageTitle title="Subjects" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <ChildPicker kids={data.kids} current={data.child.id} base="/app/subjects" />
        <span className="text-sm text-muted">
          {data.child.name}: {KEY_STAGE_NAME[ks]}, {regionName(region)}
          {data.child.schoolYear ? "" : " (set their school year in Settings for a better match)"}
        </span>
      </div>
      <p className="mb-2 max-w-3xl text-muted">How much of each subject you&apos;ve planned and taught. Gaps are fine early on: start with one or two subjects and add more.</p>
      <p className="mb-6 max-w-3xl text-sm text-muted">{LEGAL_NOTE}</p>
      <div className="flex flex-col gap-8">
        {TIERS.map((tier) => {
          const subjects = SUBJECT_IDS.filter((s) => subjectRule(region, ks, s).tier === tier.id);
          const covers = (r: (typeof data.rows)[number], s: string) => r.subject === s || r.also.includes(s);
          const planned = subjects.filter((s) => data.rows.some((r) => covers(r, s)));
          const missing = subjects.filter((s) => !planned.includes(s) && s !== "other");
          if (!planned.length && !missing.length) return null;
          return (
            <section key={tier.id} aria-labelledby={`tier-${tier.id}`}>
              <div className="mb-3 flex flex-wrap items-baseline gap-3">
                <h2 id={`tier-${tier.id}`} className="text-2xl font-bold">
                  {tier.name}
                </h2>
                <span className="text-sm text-muted">{tier.blurb}</span>
              </div>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {planned.map((s) => {
                  const rs = data.rows.filter((r) => covers(r, s));
                  const shared = rs.filter((r) => r.subject !== s).length;
                  const done = rs.filter((r) => r.status === "done").length;
                  const next = rs.find((r) => r.status === "planned" && r.date >= today);
                  const pct = Math.round((done / rs.length) * 100);
                  return (
                    <li key={s}>
                      <Link href={`/app/subjects/${s}?child=${data.child.id}`} className="card flex h-full flex-col gap-3 p-5 hover:outline hover:outline-2 hover:outline-line">
                        <span className="flex items-center gap-2 text-xl font-bold">
                          <span className="h-4 w-4 rounded-full" style={{ background: subjectColour(s) }} />
                          {subjectName(s)}
                        </span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${done} of ${rs.length} lessons done`}>
                          <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: subjectColour(s) }} />
                        </span>
                        <span className="text-sm text-muted">
                          {done} of {rs.length} lessons done{shared ? ` (${shared} shared with other subjects)` : ""}
                          {next ? ` · next ${niceDate(next.date, { weekday: "short", day: "numeric", month: "short" })}` : ""}
                        </span>
                        {MEANS[s] && <span className="text-sm">{MEANS[s]}</span>}
                        <span className="text-xs text-muted">In schools: {subjectRule(region, ks, s).inSchool}</span>
                      </Link>
                    </li>
                  );
                })}
                {missing.map((s) => (
                  <li key={s}>
                    <div className={cx("flex h-full flex-col gap-2 rounded-[var(--radius)] border-2 border-dashed p-5", tier.id === "optional" ? "border-line" : "border-warn")}>
                      <span className="flex flex-wrap items-center gap-2 text-xl font-bold">
                        <span className="h-4 w-4 rounded-full opacity-60" style={{ background: subjectColour(s) }} />
                        <span>{subjectName(s)}</span>
                        {tier.id !== "optional" && <Badge tone="warn">Not planned yet</Badge>}
                      </span>
                      {MEANS[s] && <span className="text-sm">{MEANS[s]}</span>}
                      <span className="text-xs text-muted">In schools: {subjectRule(region, ks, s).inSchool}</span>
                      <span className="mt-auto flex flex-wrap gap-x-4">
                        {canEdit(ctx.role) && (
                          <Link href={`/app/library/lessons/new?subject=${s}`} className={cx(linkStyles, "text-sm")}>
                            Make a lesson<span className="sr-only">: {subjectName(s)}</span>
                          </Link>
                        )}
                        <Link href={`/app/progress/curriculum?child=${data.child.id}&subject=${s}`} className={cx(linkStyles, "text-sm")}>
                          See the goals<span className="sr-only">: {subjectName(s)}</span>
                        </Link>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
