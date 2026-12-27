import { and, eq, gte } from "drizzle-orm";
import { activityLog } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Card, NoChild, Notice, cx } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { addDays } from "@/plan/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { workload } from "@/progress/compute";
import { childEvents } from "@/progress/load";
import { wellbeingWeeks } from "@/compliance/wellbeing";

const MOOD = {
  green: { name: "Ready", cls: "bg-good text-on-solid", letter: "R" },
  amber: { name: "Wobbly", cls: "bg-warn-soft text-warn", letter: "W" },
  red: { name: "Not great", cls: "bg-bad text-on-solid", letter: "N" },
} as const;

export default async function WellbeingPage(props: PageProps<"/app/compliance/wellbeing">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const from = addDays(today, -7 * 12);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const days = workload(await childEvents(tx, child.id, from));
    const acts = await tx.select().from(activityLog).where(and(eq(activityLog.childId, child.id), gte(activityLog.happenedOn, from)));
    return { kids, child, weeks: wellbeingWeeks(days, acts, today) };
  });
  if (!data) return <NoChild />;
  const { kids, child, weeks } = data;
  const maxMin = Math.max(60, ...weeks.map((w) => w.minutes));
  const any = weeks.some((w) => w.lessonDays || w.checkIns.length || w.social || w.physicalMinutes);
  return (
    <div className="flex flex-col gap-5">
      <ChildPicker kids={kids} current={child.id} base="/app/compliance/wellbeing" />
      <p className="max-w-3xl text-muted">
        The last twelve weeks for {child.name}: morning check-ins, how lessons felt, time on lessons, and time with others and being active. One bad day is normal. Look for a run of them.
      </p>
      <p className="flex flex-wrap gap-3 text-sm" aria-label="Key">
        {Object.values(MOOD).map((m) => (
          <span key={m.name} className="flex items-center gap-1.5">
            <span className={cx("inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold", m.cls)}>{m.letter}</span>
            {m.name}
          </span>
        ))}
      </p>
      {!any ? (
        <Notice>Nothing here yet. {child.name} is asked how they feel at the start of the day and after each lesson on their screen, and the answers show up here.</Notice>
      ) : (
        <Card className="overflow-x-auto !p-0">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b-2 border-line">
                <th className="px-4 py-2.5">Week of</th>
                <th className="px-2 py-2.5">Morning check-ins</th>
                <th className="px-2 py-2.5">Lessons felt</th>
                <th className="px-2 py-2.5">Time on lessons</th>
                <th className="px-2 py-2.5">Asked for help</th>
                <th className="px-4 py-2.5">Friends and clubs · active</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week} className="border-t border-line">
                  <td className="whitespace-nowrap px-4 py-2">{niceDate(w.week, { day: "numeric", month: "short" })}</td>
                  <td className="px-2 py-2">
                    <span className="flex gap-1">
                      {w.checkIns.map((c) => {
                        const m = MOOD[c.mood as keyof typeof MOOD];
                        return m ? (
                          <span key={c.date} title={`${niceDate(c.date, { weekday: "long" })}: ${m.name}`} className={cx("inline-flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold", m.cls)}>
                            <span aria-hidden>{m.letter}</span>
                            <span className="sr-only">
                              {niceDate(c.date, { weekday: "long" })}: {m.name}
                            </span>
                          </span>
                        ) : null;
                      })}
                      {w.checkIns.length === 0 && <span className="text-muted">none</span>}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2">
                    {w.moods.green + w.moods.amber + w.moods.red === 0 ? (
                      <span className="text-muted">none</span>
                    ) : (
                      <>
                        {w.moods.green} ready, {w.moods.amber} wobbly, {w.moods.red} not great
                      </>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <span className="flex items-center gap-2">
                      <span className="h-2.5 rounded-full bg-accent" style={{ width: `${Math.max(2, (w.minutes / maxMin) * 96)}px` }} aria-hidden />
                      <span className="whitespace-nowrap tabular-nums">
                        {w.minutes} min{w.lessonDays ? `, ${w.lessonDays} ${w.lessonDays === 1 ? "day" : "days"}` : ""}
                      </span>
                    </span>
                  </td>
                  <td className="px-2 py-2 tabular-nums">{w.helps}</td>
                  <td className="whitespace-nowrap px-4 py-2">
                    {w.social} · {w.physicalMinutes} min
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <p className="text-sm text-muted">
        Time on lessons is measured from the first to the last thing done in each lesson on the child&apos;s screen, so work on paper away from the screen isn&apos;t counted.
      </p>
    </div>
  );
}
