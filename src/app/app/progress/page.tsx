import Link from "next/link";
import { Badge, Card, CardTitle, EmptyState, NoChild, buttonStyles, chipStyles, cx } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { addDays } from "@/plan/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { firstGoes, graphemes, misspellings, skillsByWeek, timings, troubleList, workload } from "@/progress/compute";
import { childEvents, skillName } from "@/progress/load";

const RANGES = [
  { id: "30", name: "Last 30 days", days: 30 },
  { id: "90", name: "Last 3 months", days: 90 },
  { id: "all", name: "Everything", days: null },
] as const;

const MOOD = { green: { name: "Ready", tone: "good" }, amber: { name: "Wobbly", tone: "warn" }, red: { name: "Not great", tone: "bad" } } as const;
const pct = (r: number, t: number) => (t ? Math.round((r / t) * 100) : 0);
const short = (d: string) => niceDate(d, { weekday: "short", day: "numeric", month: "short" });

const RAMP = ["#e7f0fb", "#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#1c5cab"];
const rampFor = (p: number) => RAMP[Math.min(RAMP.length - 1, Math.floor((p / 100) * (RAMP.length - 1) + 0.0001))];

export default async function ProgressPage(props: PageProps<"/app/progress">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const range = RANGES.find((r) => r.id === sp.range) ?? RANGES[0];
  const from = range.days ? addDays(today, -range.days) : undefined;
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    return { kids, child, events: await childEvents(tx, child.id, from) };
  });
  if (!data) return <NoChild />;
  const { kids, child, events } = data;
  const goes = firstGoes(events);
  const trouble = troubleList(goes);
  const sounds = graphemes(goes);
  const skills = skillsByWeek(goes);
  const times = timings(events);
  const spells = misspellings(events);
  const days = workload(events);
  const totalRight = goes.filter((g) => g.correct).length;
  const minutes = days.reduce((a, d) => a + d.minutes, 0);
  const base = `/app/progress?child=${child.id}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <ChildPicker kids={kids} current={child.id} base="/app/progress" />
        <nav aria-label="Time range" className="ml-auto flex flex-wrap gap-1.5">
          {RANGES.map((r) => (
            <Link
              key={r.id}
              href={`${base}&range=${r.id}`}
              aria-current={r.id === range.id ? "true" : undefined}
              className={chipStyles(r.id === range.id)}
            >
              {r.name}
            </Link>
          ))}
        </nav>
      </div>

      {events.length === 0 ? (
        <EmptyState
          title="Nothing to show yet"
          action={
            <Link href="/app/teach" className={buttonStyles.primary}>
              Go to Teach
            </Link>
          }
        >
          <p>
            This page fills itself in as {child.name} does lessons on their screen. It shows what they get right first time, which words or sums need another go, and how
            they&apos;re feeling.
          </p>
          <p>No lessons were done in the time picked above.</p>
        </EmptyState>
      ) : (
        <>
          <p className="text-lg">
            {range.name}: <strong>{days.length}</strong> {days.length === 1 ? "day" : "days"} of lessons, <strong>{Math.round(minutes / 60 * 10) / 10}</strong> hours, and{" "}
            <strong>{pct(totalRight, goes.length)}%</strong> right first go ({totalRight} of {goes.length}).
          </p>

          <Card>
            <CardTitle>Worth another go</CardTitle>
            {trouble.length === 0 ? (
              <p className="text-good">Nothing outstanding: everything&apos;s latest first go was right.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[32rem] text-left text-sm">
                  <thead className="text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">What</th>
                      <th className="py-2 pr-3 font-semibold">Skill</th>
                      <th className="py-2 pr-3 font-semibold">Last tried</th>
                      <th className="py-2 pr-3 font-semibold">Said</th>
                      <th className="py-2 font-semibold">Right first go</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {trouble.slice(0, 30).map((t) => (
                      <tr key={`${t.skill}|${t.item}`}>
                        <td className="py-2 pr-3 font-reading text-base font-semibold">{t.item}</td>
                        <td className="py-2 pr-3">{skillName(t.skill)}</td>
                        <td className="py-2 pr-3 tabular-nums">{short(t.lastDate)}</td>
                        <td className="py-2 pr-3 font-reading">{t.said ?? ""}</td>
                        <td className="py-2 tabular-nums">
                          {t.right} of {t.tries} days
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {sounds.length > 0 && (
            <Card>
              <CardTitle>Phonics sounds</CardTitle>
              <p className="mb-3 text-sm text-muted">How often words with each sound were right first go. Weakest first. Darker means more often right.</p>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                {sounds.map((s) => {
                  const p = pct(s.right, s.total);
                  return (
                    <li
                      key={s.grapheme}
                      title={s.missed.length ? `Missed: ${s.missed.join(", ")}` : undefined}
                      className="flex flex-col items-center rounded-xl p-2 text-center"
                      style={{ background: rampFor(p), color: p >= 70 ? "#ffffff" : "#1d1d1b" }}
                    >
                      <span className="font-reading text-2xl font-bold">{s.grapheme}</span>
                      <span className="text-xs font-semibold tabular-nums">
                        {p}% · {s.right}/{s.total}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          <Card>
            <CardTitle>Skills, week by week</CardTitle>
            <ul className="flex flex-col divide-y divide-line">
              {skills.map((s) => (
                <li key={s.skill} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="min-w-48 flex-1 font-semibold">{skillName(s.skill)}</span>
                  <WeekBars weeks={s.weeks} />
                  <span className="w-28 text-right text-sm tabular-nums">
                    {pct(s.right, s.total)}% <span className="text-muted">of {s.total}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            {times.length > 0 && (
              <Card>
                <CardTitle>Reading speed</CardTitle>
                <p className="mb-2 text-sm text-muted">Seconds to read the speed-read line. Lower is faster.</p>
                <ul className="flex flex-col gap-1 text-sm">
                  {times.slice(-12).map((t, i, list) => {
                    const best = Math.min(...list.map((x) => x.seconds));
                    return (
                      <li key={i} className="flex items-center gap-3">
                        <span className="w-28 tabular-nums text-muted">{short(t.date)}</span>
                        <span className="h-3 rounded-full bg-accent" style={{ width: `${Math.max(6, (t.seconds / Math.max(...list.map((x) => x.seconds))) * 60)}%` }} aria-hidden="true" />
                        <span className={cx("tabular-nums", t.seconds === best && "font-bold text-good")}>
                          {t.seconds.toFixed(1)}s{t.seconds === best ? " best" : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
            {spells.length > 0 && (
              <Card>
                <CardTitle>Spellings in written work</CardTitle>
                <ul className="flex flex-col gap-1.5">
                  {spells.slice(0, 20).map((m, i) => (
                    <li key={i} className="flex flex-wrap items-baseline gap-2">
                      <span className="font-reading text-lg font-semibold">{m.word}</span>
                      <span className="text-muted">written as</span>
                      <span className="font-reading text-lg">{m.wrote}</span>
                      <span className="ml-auto text-xs tabular-nums text-muted">{short(m.date)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>

          <Card>
            <CardTitle>Workload and wellbeing</CardTitle>
            <p className="mb-3 text-sm text-muted">Time on lessons each day, help asked for, the morning check-in and how lessons felt.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead className="text-muted">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Day</th>
                    <th className="py-2 pr-3 font-semibold">Minutes</th>
                    <th className="py-2 pr-3 font-semibold">Lessons</th>
                    <th className="py-2 pr-3 font-semibold">Help</th>
                    <th className="py-2 pr-3 font-semibold">Check-in</th>
                    <th className="py-2 font-semibold">Lessons felt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[...days].reverse().slice(0, 21).map((d) => (
                    <tr key={d.date}>
                      <td className="py-2 pr-3 tabular-nums">{short(d.date)}</td>
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2">
                          <span className="inline-block h-2.5 rounded-full bg-accent" style={{ width: Math.min(120, d.minutes) }} aria-hidden="true" />
                          <span className="tabular-nums">{d.minutes}</span>
                        </span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{d.lessons}</td>
                      <td className="py-2 pr-3 tabular-nums">{d.helps || ""}</td>
                      <td className="py-2 pr-3">{d.checkIn && d.checkIn in MOOD ? <Badge tone={MOOD[d.checkIn as keyof typeof MOOD].tone}>{MOOD[d.checkIn as keyof typeof MOOD].name}</Badge> : ""}</td>
                      <td className="py-2">
                        <span className="flex flex-wrap gap-1">
                          {d.moods.map((m, i) => (m in MOOD ? <Badge key={i} tone={MOOD[m as keyof typeof MOOD].tone}>{MOOD[m as keyof typeof MOOD].name}</Badge> : null))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
      {range.days && <p className="text-xs text-muted">Showing {range.name.toLowerCase()} from {short(addDays(today, -range.days))}.</p>}
    </div>
  );
}

function WeekBars({ weeks }: { weeks: { week: string; right: number; total: number }[] }) {
  const shown = weeks.slice(-8);
  return (
    <span className="flex h-8 items-end gap-1" role="img" aria-label={shown.map((w) => `week of ${short(w.week)}: ${pct(w.right, w.total)}%`).join(", ")}>
      {shown.map((w) => {
        const p = pct(w.right, w.total);
        return (
          <span key={w.week} title={`Week of ${short(w.week)}: ${w.right} of ${w.total} (${p}%)`} className="flex h-full w-3 items-end rounded-sm bg-surface-2">
            <span className="w-full rounded-sm" style={{ height: `${Math.max(8, p)}%`, background: "#3987e5" }} />
          </span>
        );
      })}
    </span>
  );
}
