import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, EmptyState, PageTitle, buttonStyles, cx, linkStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { SUBJECT_COLOURS as SUBJECT_COLOUR } from "@/activities/subjects";
import { SUBJECTS } from "@/activities/schema";
import { subjectName } from "@/activities/subjects";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { lessonResults, lessonsBetween } from "@/plan/overview";
import { SUBJECT_LABEL } from "@/plan/planner";

const STATUS: Record<string, { label: string; tone: "good" | "neutral" | "warn" }> = {
  done: { label: "Done", tone: "good" },
  skipped: { label: "Skipped", tone: "neutral" },
  planned: { label: "Planned", tone: "neutral" },
  moved: { label: "Moved", tone: "neutral" },
};

export default async function SubjectPage(props: PageProps<"/app/subjects/[subject]">) {
  const { subject } = await props.params;
  if (!(SUBJECTS as readonly string[]).includes(subject)) notFound();
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const lines = (await lessonsBetween(tx, child.id, "1900-01-01", "2999-12-31")).filter((l) => l.subject === subject || l.also.includes(subject));
    return { kids, child, lines, results: await lessonResults(tx, lines.map((l) => l.scheduledId)) };
  });
  if (!data) notFound();
  const groups = new Map<string, typeof data.lines>();
  for (const l of data.lines) groups.set(l.unit ?? "Other lessons", [...(groups.get(l.unit ?? "Other lessons") ?? []), l]);
  const colour = SUBJECT_COLOUR[subject] ?? SUBJECT_COLOUR.other;

  return (
    <>
      <Link href={`/app/subjects?child=${data.child.id}`} className={linkStyles}>
        All subjects
      </Link>
      <PageTitle title={`${SUBJECT_LABEL[subject]}: ${data.child.name}`} />
      <div className="mb-5">
        <ChildPicker kids={data.kids} current={data.child.id} base={`/app/subjects/${subject}`} />
      </div>
      {groups.size === 0 && (
        <EmptyState
          title={`No ${SUBJECT_LABEL[subject]} lessons yet`}
          action={
            <>
              <Link href={`/app/library/lessons/new?subject=${subject}`} className={buttonStyles.primary}>
                Make a lesson
              </Link>
              <Link href={`/app/progress/curriculum?child=${data.child.id}&subject=${subject}`} className={buttonStyles.ghost}>
                See the goals
              </Link>
            </>
          }
        >
          <p>Every {SUBJECT_LABEL[subject]} lesson you plan for {data.child.name} is listed here, with how it went.</p>
        </EmptyState>
      )}
      <div className="flex flex-col gap-5">
        {[...groups.entries()].map(([unit, ls]) => {
          const done = ls.filter((l) => l.status === "done").length;
          return (
            <Card key={unit} style={{ borderTop: `6px solid ${colour}` }}>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-bold">
                  {ls[0].unitId ? (
                    <Link href={`/app/plan/units/${ls[0].unitId}`} className="inline-flex min-h-11 items-center hover:underline">
                      {unit}
                    </Link>
                  ) : (
                    unit
                  )}
                </h2>
                <span className="text-sm text-muted">
                  {done} of {ls.length} done
                </span>
              </div>
              <ol className="flex flex-col divide-y divide-line">
                {ls.map((l, i) => {
                  const r = data.results.get(l.scheduledId);
                  const st = STATUS[l.status] ?? STATUS.planned;
                  return (
                    <li key={l.scheduledId} className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5", l.date === today && "font-semibold")}>
                      <span className="w-6 text-right tabular-nums text-muted">{i + 1}</span>
                      <span className="w-28 text-sm tabular-nums text-muted">{niceDate(l.date, { weekday: "short", day: "numeric", month: "short" })}</span>
                      <Link href={`/app/teach/${l.dayId}`} className="flex min-h-11 min-w-0 flex-1 basis-40 items-center underline decoration-line underline-offset-2 hover:decoration-ink">
                        {l.title}
                      </Link>
                      {l.subject !== subject && <Badge>Part of {subjectName(l.subject)}</Badge>}
                      {l.subject === subject && l.also.length > 0 && <Badge>Also {l.also.map(subjectName).join(", ")}</Badge>}
                      {r && r.total > 0 && (
                        <Badge tone={r.right === r.total ? "good" : "neutral"}>
                          {r.right} of {r.total} right first go
                        </Badge>
                      )}
                      {r && r.photos > 0 && <Badge>{r.photos} photo{r.photos === 1 ? "" : "s"}</Badge>}
                      {(l.status !== "planned" || l.date < today) && <Badge tone={l.status === "planned" ? "warn" : st.tone}>{l.status === "planned" ? "Not done" : st.label}</Badge>}
                    </li>
                  );
                })}
              </ol>
            </Card>
          );
        })}
      </div>
    </>
  );
}
