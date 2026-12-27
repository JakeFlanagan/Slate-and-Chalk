import Link from "next/link";
import { SUBJECT_IDS, subjectColour, subjectName } from "@/activities/subjects";
import { ConfirmForm } from "@/components/confirm-form";
import { Badge, Button, Card, CardTitle, Notice, buttonStyles, chipStyles, cx, plural } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids, pickChild } from "@/plan/kids";
import { childTimetable } from "@/plan/planner";
import { yearOf } from "@/planning/year";
import { plansInUse } from "@/plans/apply";
import { LEVELS, STAGES, levelUnits, planUnits, planWeek } from "@/plans/ready";
import { removeReadyPlan } from "./actions";
import { StartPlan } from "./start-plan";

export default async function ReadyPage(props: PageProps<"/app/plan/ready">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    return {
      kids,
      child,
      using: child ? await plansInUse(tx, child.id) : [],
      hasTimetable: child ? (await childTimetable(tx, ctx.householdId, child.id)).slots.length > 0 : false,
    };
  });
  const { kids, child } = data;
  const stages = STAGES.filter((s) => planUnits(s.id).length > 0);
  const usual = child ? yearOf(child, today, ctx.settings.region) : 1;
  const stage = stages.find((s) => s.id === sp.year) ?? stages.find((s) => s.year === usual) ?? stages[stages.length - 1];
  const level = LEVELS.find((l) => l.id === sp.level) ?? null;
  const href = (more: Record<string, string | undefined>) =>
    `/app/plan/ready?${new URLSearchParams(Object.entries({ child: child?.id, year: stage?.id, ...more }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  if (!stage) return <p className="text-muted">There are no ready-made plans in this copy of the app.</p>;

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        Lessons for the whole year, already written, with notes on what to say and do. Choose a year and how much you want to take on. You can change any lesson, swap plans, or take
        one out again.
      </p>
      {data.using.map((u) => (
        <Card key={u.title} className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">
              {child!.name} is using {u.title}
            </h2>
            <p className="text-sm text-muted">
              {u.taught} of {u.total} lessons taught
            </p>
          </div>
          {canEdit(ctx.role) && (
            <ConfirmForm ask={`Take "${u.title}" out of ${child!.name}'s plan? Lessons you've taught stay on the record. The rest are removed, along with any changes you've made to them.`} action={removeReadyPlan.bind(null, child!.id, u.title)}>
              <Button type="submit" variant="secondary">
                Take it out
              </Button>
            </ConfirmForm>
          )}
        </Card>
      ))}
      {child && <ChildPicker kids={kids} current={child.id} base="/app/plan/ready" />}
      {child && !stages.some((s) => s.year === usual) && (
        <Notice>
          There&apos;s no ready-made plan for {child.name}&apos;s year yet. You can use one below if it suits them, or{" "}
          <Link href={`/app/plan/pack?child=${child.id}`} className="underline">
            make a planning pack
          </Link>{" "}
          for their own year.
        </Notice>
      )}
      <nav aria-label="Year" className="flex flex-wrap gap-2">
        {stages.map((s) => (
          <Link key={s.id} href={href({ year: s.id })} aria-current={s.id === stage.id ? "true" : undefined} className={chipStyles(s.id === stage.id)}>
            {s.name}
            {child && s.year === usual && <span className="font-normal">({child.name})</span>}
          </Link>
        ))}
      </nav>
      <h2 className="text-xl font-bold">
        {stage.name} <span className="text-base font-normal text-muted">{[stage.stage, stage.ages].join(", ")}</span>
      </h2>
      <ul className="grid gap-4 lg:grid-cols-3">
        {LEVELS.map((l) => {
          const units = levelUnits(stage.id, l.id);
          const written = new Set(units.map((u) => u.subject));
          const week = planWeek(stage.id, l.id).flatMap((s) => (s.kind === "lesson" && s.subject ? [{ subject: s.subject, minutes: s.minutes * s.days.length }] : []));
          const minutes = week.reduce((n, s) => n + (written.has(s.subject) ? s.minutes : 0), 0);
          const missing = [...new Set(week.map((s) => s.subject))].filter((s) => !written.has(s)).map(subjectName);
          const open = level?.id === l.id;
          return (
            <li key={l.id} className={cx("card flex flex-col gap-3 p-5", open && "outline outline-2 outline-ink")}>
              <div>
                <p className="text-sm font-semibold text-muted">{l.short}</p>
                <h3 className="text-xl font-bold">{l.name}</h3>
              </div>
              <p>{l.blurb}</p>
              <p className="mt-auto text-sm text-muted">
                {units.reduce((n, u) => n + u.lessons.length, 0)} lessons in {plural(written.size, "subject")}. About {Math.round((minutes / 60) * 2) / 2} hours of lessons a week.
              </p>
              {missing.length > 0 && <p className="text-sm">Not written yet: {missing.join(", ")}. You&apos;d plan these yourself.</p>}
              <Link href={href({ level: l.id })} scroll={false} className={cx(open ? buttonStyles.secondary : buttonStyles.primary, "self-start")}>
                {open ? "Chosen" : `Look at ${l.name}`}
              </Link>
            </li>
          );
        })}
      </ul>
      {level && (
        <>
          <Card className="flex flex-col gap-4">
            <CardTitle className="mb-0!">
              Use {stage.name} {level.name}
            </CardTitle>
            {!child ? (
              <Link href="/app/settings#children" className={`${buttonStyles.primary} self-start`}>
                Add a child first
              </Link>
            ) : (
              canEdit(ctx.role) && <StartPlan key={`${stage.id}${level.id}${child.id}`} stage={stage.id} level={level.id} childId={child.id} childName={child.name} today={today} hasTimetable={data.hasTimetable} />
            )}
            {level.id !== "essentials" && (
              <p className="text-sm text-muted">Read the PSHE lessons before you teach them. They cover body safety, and for older children loss and growing up.</p>
            )}
            <p className="text-sm text-muted">
              Want to read or change it first?{" "}
              <a className="font-semibold underline" download href={`/api/export/plan?year=${stage.id}&level=${level.id}`}>
                Download it as a spreadsheet
              </a>
              , then load it under Import.
            </p>
          </Card>
          <Card>
            <CardTitle>What&apos;s in it</CardTitle>
            <div className="flex flex-col gap-2">
              {SUBJECT_IDS.filter((s) => levelUnits(stage.id, level.id).some((u) => u.subject === s)).map((s) => {
                const units = levelUnits(stage.id, level.id).filter((u) => u.subject === s);
                return (
                  <details key={s} className="rounded-xl bg-surface-2 px-4 py-1" style={{ borderLeft: `6px solid ${subjectColour(s)}` }}>
                    <summary className="min-h-11 cursor-pointer py-2.5 font-bold">
                      {subjectName(s)} <span className="font-normal text-muted">{units.reduce((n, u) => n + u.lessons.length, 0)} lessons</span>
                    </summary>
                    <ol className="mb-3 mt-2 flex flex-col gap-4">
                      {units.map((u) => (
                        <li key={`${u.week}${u.title}`}>
                          <h4 className="font-semibold">
                            {u.title} <span className="font-normal text-muted">from week {u.week}</span> {u.advanced && <Badge>Advanced</Badge>}
                          </h4>
                          {u.description && <p className="text-sm">{u.description}</p>}
                          <p className="text-sm text-muted">{u.lessons.map((x) => x.title).join(", ")}</p>
                        </li>
                      ))}
                    </ol>
                  </details>
                );
              })}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
