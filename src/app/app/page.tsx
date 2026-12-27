import Link from "next/link";
import { cookies } from "next/headers";
import { inArray } from "drizzle-orm";
import { days } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, Card, CardTitle, Initial, PageTitle, buttonStyles, cx, linkStyles } from "@/components/ui";
import { SUBJECT_COLOURS as SUBJECT_COLOUR } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { householdPeople } from "@/lib/people";
import { canEdit } from "@/lib/roles";
import { mondayOf, daysBetween } from "@/plan/dates";
import { activeKids } from "@/plan/kids";
import { childToday } from "@/plan/overview";
import { HIDE_SETUP, setupSteps, type SetupStep } from "@/plan/first-run";
import { SUBJECT_LABEL, loadYears } from "@/plan/planner";
import { termOn } from "@/plan/terms";
import { watchList } from "@/compliance/watch";
import { WatchList } from "@/compliance/watch-list";
import { pushAlong } from "./plan/actions";
import { hideSetup } from "./setup-actions";
import { putOnScreen } from "./teach/actions";

export const metadata = { title: "Today" };

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function TodayPage() {
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const perChild = await Promise.all(kids.map(async (k) => ({ child: k, ...(await childToday(tx, k.id, today)) })));
    const years = await loadYears(tx);
    const steps = await setupSteps(tx);
    const watch = await watchList(tx, today, ctx.settings.region);
    const dayIds = perChild.flatMap((c) => (c.dayId ? [c.dayId] : []));
    const teachers = new Map(dayIds.length ? (await tx.select({ id: days.id, teacherId: days.teacherId }).from(days).where(inArray(days.id, dayIds))).map((d) => [d.id, d.teacherId]) : []);
    return { perChild, teachers, years, steps, watch };
  });
  const people = await householdPeople(ctx.householdId);
  const teacherName = (id?: string | null) => (id === ctx.user.id ? "you're" : people.find((p) => p.id === id)?.name && `${people.find((p) => p.id === id)!.name} is`);
  const term = termOn(today, data.years);
  const termWeek = term && term.kind !== "holiday" ? Math.floor(daysBetween(mondayOf(term.startsOn), today) / 7) + 1 : null;
  const firstName = ctx.user.name.split(" ")[0];
  const unfinished = editable && data.steps.some((s) => !s.done);
  const hidden = (await cookies()).get(HIDE_SETUP)?.value === "1";
  const guiding = unfinished && !hidden;

  return (
    <>
      <PageTitle
        eyebrow={`${niceDate(today)}${term ? ` · ${term.name}${termWeek ? `, week ${termWeek}` : ""}` : ""}`}
        title={`${greeting(new Date())}, ${firstName}`}
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-5">
          {guiding && <SetupGuide steps={data.steps} />}
          {data.perChild.length === 0 && !guiding && (
            <Card>
              <p className="mb-3">Add your first child to start planning their lessons.</p>
              <Link href="/app/settings#children" className={buttonStyles.primary}>
                Add a child
              </Link>
            </Card>
          )}
          {data.perChild.map((c) => (
            <Card key={c.child.id} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <Initial name={c.child.name} colour={c.child.colour} />
                <div>
                  <h2 className="text-xl font-bold">{c.child.name}</h2>
                  <p className="text-sm text-muted">
                    {c.week.total > 0 ? `This week: ${c.week.done} of ${c.week.total} lessons done` : "No lessons this week yet"}
                    {people.length > 1 && c.dayId && teacherName(data.teachers.get(c.dayId)) && ` · ${teacherName(data.teachers.get(c.dayId))} teaching today`}
                  </p>
                </div>
                {c.dayId && (
                  <div className="ml-auto flex flex-wrap gap-2">
                    {editable && c.child.activeDayId !== c.dayId && (
                      <form action={putOnScreen.bind(null, c.child.id, c.dayId)}>
                        <Button type="submit" variant="secondary">
                          Put on {c.child.name}&apos;s screen
                        </Button>
                      </form>
                    )}
                    <Link href={`/app/teach/${c.dayId}`} className={buttonStyles.primary}>
                      Teach today
                    </Link>
                  </div>
                )}
              </div>
              {c.missed > 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl bg-warn-soft px-4 py-2.5 text-sm font-semibold text-warn">
                  {c.missed} {c.missed === 1 ? "lesson" : "lessons"} from earlier days didn&apos;t happen.
                  {editable && (
                    <form action={pushAlong.bind(null, c.child.id)} className="ml-auto">
                      <button className={linkStyles}>Move them to the next free days</button>
                    </form>
                  )}
                </div>
              )}
              {c.todays.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {c.todays.map((l) => (
                    <li key={l.scheduledId} className="flex items-center gap-3 rounded-xl bg-surface-2 p-3" style={{ borderLeft: `6px solid ${SUBJECT_COLOUR[l.subject] ?? SUBJECT_COLOUR.other}` }}>
                      <span className="w-12 tabular-nums text-muted">{l.startsAt}</span>
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{SUBJECT_LABEL[l.subject]}</span> · {l.title}
                        {l.unit && <span className="block text-sm text-muted">{l.unit}</span>}
                      </span>
                      {l.status === "done" && <Badge tone="good">Done</Badge>}
                      {l.status === "skipped" && <Badge>Skipped</Badge>}
                    </li>
                  ))}
                </ul>
              ) : (
                <>
                  <p className="text-muted">
                    Nothing planned for today.
                    {c.next.length > 0 && ` Next: ${niceDate(c.next[0].date)}, ${c.next.map((l) => SUBJECT_LABEL[l.subject]).join(", ")}.`}
                  </p>
                  {editable && !guiding && c.next.length === 0 && (
                    <Link href="/app/library/lessons/new" className={cx(buttonStyles.secondary, "self-start")}>
                      Make a lesson
                    </Link>
                  )}
                </>
              )}
              <Link href={`/app/plan?child=${c.child.id}`} className={cx(linkStyles, "self-start")}>
                See {c.child.name}&apos;s week
              </Link>
            </Card>
          ))}
        </div>
        <aside className="flex flex-col gap-5">
          <Card>
            <CardTitle>Keep an eye on</CardTitle>
            <p className="mb-3 text-sm text-muted">Gentle reminders for good records. None of them are urgent unless they say so.</p>
            <WatchList items={data.watch} limit={guiding ? 3 : 6} />
            <Link href="/app/compliance" className={cx(linkStyles, "mt-2 text-sm")}>
              See all reminders
            </Link>
          </Card>
          {unfinished && hidden && (
            <form action={hideSetup.bind(null, false)}>
              <button className={linkStyles}>Show the setup steps again</button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
}

function SetupGuide({ steps }: { steps: SetupStep[] }) {
  const next = steps.findIndex((s) => !s.done);
  const done = steps.filter((s) => s.done).length;
  return (
    <Card>
      <CardTitle className="mb-1 !text-2xl">Getting set up</CardTitle>
      <p className="mb-4 text-muted">
        {done} of {steps.length} done. Take them in order, a few minutes each. Everything can be changed later.
      </p>
      <ol className="flex flex-col gap-2">
        {steps.map((s, i) => (
          <li key={s.id} aria-current={i === next ? "step" : undefined} className={cx("flex gap-3 rounded-xl px-3 py-2.5", i === next && "bg-surface-2 outline outline-2 outline-ink !py-4")}>
            <span
              aria-hidden="true"
              className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold", s.done ? "bg-good-soft text-good" : i === next ? "bg-accent text-accent-ink" : "border-2 border-field text-muted")}
            >
              {s.done ? "✓" : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2 pt-0.5">
              {i > next && !s.done ? (
                <Link href={s.href} className="-my-1.5 flex min-h-11 items-center self-stretch text-muted hover:underline">
                  {s.label}
                </Link>
              ) : (
                <span className={s.done ? "text-muted" : "text-lg font-bold"}>
                  {s.label}
                  {s.done && <span className="font-semibold text-good"> (done)</span>}
                </span>
              )}
              {i === next && (
                <>
                  <span className="text-muted">{s.why}</span>
                  <Link href={s.href} className={buttonStyles.primary}>
                    {s.button}
                  </Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ol>
      <form action={hideSetup.bind(null, true)} className="mt-3">
        <button className={cx(linkStyles, "text-sm !font-normal text-muted")}>I&apos;ll do this myself, hide the steps</button>
      </form>
    </Card>
  );
}
