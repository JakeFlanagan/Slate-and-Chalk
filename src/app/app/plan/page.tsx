import Link from "next/link";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { days, lessons, scheduledLessons, unitAssignments, units } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, Card, NoChild, Notice, buttonStyles, cx, linkStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { SUBJECT_COLOURS as SUBJECT_COLOUR } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { addDays, isISODate, mondayOf } from "@/plan/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { SUBJECT_LABEL, childTimetable, loadYears, missedCount } from "@/plan/planner";
import { openOn, termOn } from "@/plan/terms";
import { pushAlong, setLessonStatus, skipDay } from "./actions";

export const metadata = { title: "Plan" };

const STATUS = { planned: "", done: "Done", skipped: "Skipped", moved: "Moved" } as const;

export default async function CalendarPage(props: PageProps<"/app/plan">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const today = todayIn(ctx.settings.timezone);
  const week = isISODate(sp.week) ? mondayOf(sp.week) : mondayOf(today);

  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const end = addDays(week, 6);
    const ds = await tx.select().from(days).where(and(eq(days.childId, child.id), gte(days.date, week), lte(days.date, end)));
    const ls = ds.length
      ? await tx
          .select({ sl: scheduledLessons, title: lessons.title, subject: lessons.subject, unit: units.title })
          .from(scheduledLessons)
          .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
          .leftJoin(unitAssignments, eq(unitAssignments.id, scheduledLessons.unitAssignmentId))
          .leftJoin(units, eq(units.id, unitAssignments.unitId))
          .where(inArray(scheduledLessons.dayId, ds.map((d) => d.id)))
          .orderBy(asc(scheduledLessons.position))
      : [];
    const { slots } = await childTimetable(tx, ctx.householdId, child.id);
    return { kids, child, ds, ls, slots, years: await loadYears(tx), missed: await missedCount(tx, child.id, today) };
  });
  if (!data) return <NoChild />;
  const { kids, child, ds, ls, slots, years, missed } = data;

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(
    (d, i) => i < 5 || slots.some((s) => s.weekday === i + 1) || ds.some((x) => x.date === d),
  );
  const base = `/app/plan?child=${child.id}`;
  const noSetup = slots.length === 0 || years.length === 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ChildPicker kids={kids} current={child.id} base="/app/plan" />
        <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto">
          <Link className={buttonStyles.ghost} href={`${base}&week=${addDays(week, -7)}`} aria-label="Previous week">
            ← Before
          </Link>
          <Link className={buttonStyles.secondary} href={`${base}&week=${mondayOf(today)}`}>
            This week
          </Link>
          <Link className={buttonStyles.ghost} href={`${base}&week=${addDays(week, 7)}`} aria-label="Next week">
            After →
          </Link>
        </div>
      </div>

      {noSetup && (
        <Notice tone="warn">
          The calendar fills itself in once it knows your days. Set up{" "}
          {years.length === 0 && (
            <Link className="underline" href="/app/plan/year">
              the school year
            </Link>
          )}
          {years.length === 0 && slots.length === 0 && " and "}
          {slots.length === 0 && (
            <Link className="underline" href={`/app/plan/timetable?child=${child.id}`}>
              {child.name}&apos;s timetable
            </Link>
          )}
          , then add some{" "}
          <Link className="underline" href="/app/library/lessons">
            lessons
          </Link>
          .
        </Notice>
      )}

      {missed > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-warn-soft px-4 py-3 font-semibold text-warn">
          <span>
            {missed} {missed === 1 ? "lesson" : "lessons"} from earlier days didn&apos;t happen.
          </span>
          {editable && (
            <form action={pushAlong.bind(null, child.id)} className="ml-auto">
              <Button type="submit">Move them to the next free days</Button>
            </form>
          )}
        </div>
      )}

      <p className="text-sm text-muted">
        Week of {niceDate(week, { day: "numeric", month: "long", year: "numeric" })}
        {termOn(week, years) ? ` · ${termOn(week, years)!.name}` : ""}
      </p>

      {!noSetup && ls.length === 0 && weekDays.some((d) => openOn(d, years)) && (
        <Card className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 basis-64">Nothing planned this week. Make a lesson and choose a day for it, or give a unit a start date and its lessons land here.</p>
          {editable && (
            <Link href="/app/library/lessons/new" className={buttonStyles.primary}>
              Make a lesson
            </Link>
          )}
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">
        {weekDays.map((date) => {
          const d = ds.find((x) => x.date === date);
          const dayLessons = d ? ls.filter((l) => l.sl.dayId === d.id) : [];
          const term = termOn(date, years);
          const holiday = term?.kind === "holiday";
          const closed = !openOn(date, years);
          const skipped = d?.status === "skipped";
          const isToday = date === today;
          return (
            <Card key={date} className={cx("flex flex-col gap-2 !p-3 md:min-h-40", (closed || skipped) && "opacity-80", isToday && "outline outline-4 outline-highlight")}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-bold">{niceDate(date, { weekday: "short", day: "numeric", month: "short" })}</h2>
                {isToday && <Badge tone="warn">Today</Badge>}
              </div>
              {holiday && <Badge>{term!.name}</Badge>}
              {!holiday && closed && <Badge>No school</Badge>}
              {skipped && <Badge tone="warn">Day off</Badge>}
              <ul className="flex flex-col gap-1.5">
                {dayLessons.map((l) => (
                  <li key={l.sl.id} className="rounded-lg bg-surface-2 p-2 text-sm" style={{ borderLeft: `5px solid ${SUBJECT_COLOUR[l.subject] ?? SUBJECT_COLOUR.other}` }}>
                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums text-muted">{l.sl.startsAt?.slice(0, 5)}</span>
                      <span className="font-semibold">{SUBJECT_LABEL[l.subject]}</span>
                      {STATUS[l.sl.status] && <Badge tone={l.sl.status === "done" ? "good" : "neutral"}>{STATUS[l.sl.status]}</Badge>}
                    </div>
                    <p className="leading-snug">{l.title}</p>
                    {l.unit && <p className="text-xs text-muted">{l.unit}</p>}
                    {editable && date <= today && l.sl.status === "planned" && (
                      <div className="flex flex-wrap gap-x-4 text-sm">
                        <form action={setLessonStatus.bind(null, l.sl.id, "done")}>
                          <button className={cx(linkStyles, "text-good")}>Taught it</button>
                        </form>
                        <form action={setLessonStatus.bind(null, l.sl.id, "skipped")}>
                          <button className={cx(linkStyles, "!font-normal")}>Skipped it</button>
                        </form>
                      </div>
                    )}
                    {editable && l.sl.status !== "planned" && l.sl.status !== "moved" && !d?.status.match(/in_progress|done/) && (
                      <form action={setLessonStatus.bind(null, l.sl.id, "planned")} className="text-sm">
                        <button className={cx(linkStyles, "!font-normal")}>Undo</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap gap-x-4 pt-1 text-sm">
                {d && dayLessons.length > 0 && (
                  <Link className={linkStyles} href={`/app/teach/${d.id}`}>
                    Teach
                  </Link>
                )}
                {editable && !closed && date >= today && d?.status !== "in_progress" && d?.status !== "done" && (
                  <form action={skipDay.bind(null, child.id, date, !skipped)}>
                    <button className={cx(linkStyles, "!font-normal")}>{skipped ? "Back on" : "Day off"}</button>
                  </form>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
