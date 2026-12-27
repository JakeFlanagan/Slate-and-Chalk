import Link from "next/link";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, Card, CardTitle, NoChild, Notice, buttonStyles, chipStyles, inlineInputStyles, inputStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { subjectColour, subjectName } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { evidenceUrl } from "@/lib/days";
import { ActionForm } from "@/components/forms";
import { canEdit } from "@/lib/roles";
import { addDays } from "@/plan/dates";
import { activeKids, pickChild } from "@/plan/kids";
import { loadYears } from "@/plan/planner";
import { ACTIVITY_KINDS, READING_MODES } from "@/records/kinds";
import { halfTerms, reportPeriod } from "@/records/periods";
import { REVIEW_SECTIONS, WEEK_SECTIONS, buildReport, sectionFor, type Report } from "@/records/report";
import { saveReportNotes } from "../actions";
import { PrintButton } from "./print-button";

const MOOD = { green: { name: "Ready", tone: "good" }, amber: { name: "Wobbly", tone: "warn" }, red: { name: "Not great", tone: "bad" } } as const;
const STATUS: Record<string, string> = { done: "Done", partly: "Partly", skipped: "Skipped", planned: "Not done" };
const moodBadge = (m: string | null) => (m && m in MOOD ? <Badge tone={MOOD[m as keyof typeof MOOD].tone}>{MOOD[m as keyof typeof MOOD].name}</Badge> : null);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const short = (d: string) => niceDate(d, { weekday: "short", day: "numeric", month: "short" });

export default async function ReportsPage(props: PageProps<"/app/records/reports">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const kind = sp.kind === "half_term" ? "half_term" : "week";
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const years = await loadYears(tx);
    const period = reportPeriod(kind, sp.from, today, years);
    return { kids, child, terms: halfTerms(years), report: period ? await buildReport(tx, { kind, child, ...period }) : null };
  });
  if (!data) return <NoChild />;
  const { kids, child, terms, report } = data;
  const base = `/app/records/reports?child=${child.id}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        <ChildPicker kids={kids} current={child.id} base={`/app/records/reports?kind=${kind}`} />
        <div className="flex flex-wrap items-center gap-2">
          {(["week", "half_term"] as const).map((k) => (
            <Link
              key={k}
              href={`${base}&kind=${k}`}
              aria-current={k === kind ? "true" : undefined}
              className={chipStyles(k === kind)}
            >
              {k === "week" ? "Weekly log" : "Half-term review"}
            </Link>
          ))}
        </div>
        {report && kind === "week" && (
          <form className="flex flex-wrap items-center gap-2" action="/app/records/reports">
            <input type="hidden" name="child" value={child.id} />
            <Link className={buttonStyles.ghost} href={`${base}&from=${addDays(report.from, -7)}`}>
              ← Week before
            </Link>
            <label className="sr-only" htmlFor="week-from">
              Week of
            </label>
            <input id="week-from" type="date" name="from" defaultValue={report.from} className={inlineInputStyles} />
            <Button type="submit" variant="secondary">
              Show
            </Button>
            <Link className={buttonStyles.ghost} href={`${base}&from=${addDays(report.from, 7)}`}>
              Week after →
            </Link>
          </form>
        )}
        {kind === "half_term" && terms.length > 0 && (
          <nav aria-label="Half-terms" className="flex flex-wrap gap-2">
            {terms.map((t) => (
              <Link
                key={t.id}
                href={`${base}&kind=half_term&from=${t.from}`}
                aria-current={report?.from === t.from ? "true" : undefined}
                className={chipStyles(report?.from === t.from)}
              >
                {t.title}
              </Link>
            ))}
          </nav>
        )}
        {report && (
          <div className="flex flex-wrap gap-2">
            <PrintButton />
            <a className={buttonStyles.secondary} href={`/api/export/report?child=${child.id}&kind=${kind}&from=${report.from}`}>
              Download the files (.zip)
            </a>
          </div>
        )}
      </div>
      {!report ? (
        <Notice>
          Set up your school year under <Link href="/app/plan/year">Plan, Year and terms</Link> to write half-term reviews.
        </Notice>
      ) : (
        <>
          <ReportView r={report} />
          {canEdit(ctx.role) && <NotesForm r={report} />}
        </>
      )}
    </div>
  );
}

function ReportView({ r }: { r: Report }) {
  const all = r.days.flatMap((d) => d.lessons);
  const done = all.filter((l) => l.status === "done");
  const activeDays = r.days.filter((d) => d.lessons.some((l) => l.status === "done")).length;
  const minutes = done.reduce((a, l) => a + l.minutes, 0);
  const sections = r.kind === "week" ? WEEK_SECTIONS : REVIEW_SECTIONS;
  return (
    <article className="flex flex-col gap-5" aria-label="Report">
      <header>
        <h2 className="text-2xl font-bold">
          {r.child.name}: {r.kind === "week" ? `week starting ${niceDate(r.from, { day: "numeric", month: "long", year: "numeric" })}` : `${r.title} review`}
        </h2>
        <p className="text-muted">
          {niceDate(r.from, { day: "numeric", month: "long" })} to {niceDate(r.to, { day: "numeric", month: "long", year: "numeric" })}
        </p>
        <p className="mt-2">
          {done.length} of {plural(all.length, "planned lesson", "planned lessons")} done over {plural(activeDays, "day", "days")}
          {minutes ? `, about ${Math.round(minutes / 6) / 10} hours on screen` : ""}. {plural(r.evidence.length, "piece", "pieces")} of evidence, {plural(r.reading.length, "reading log entry", "reading log entries")}, {plural(r.activities.length, "trip, club or activity", "trips, clubs and activities")}.
        </p>
      </header>

      {r.subjects.length > 0 && (
        <Card>
          <CardTitle>Subjects</CardTitle>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="py-1.5 pr-3">Subject</th>
                <th className="py-1.5 pr-3">Lessons done</th>
                <th className="py-1.5">Minutes</th>
              </tr>
            </thead>
            <tbody>
              {r.subjects.map((s) => (
                <tr key={s.subject} className="border-t border-line">
                  <td className="py-1.5 pr-3">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: subjectColour(s.subject) }} />
                    {subjectName(s.subject)}
                  </td>
                  <td className="py-1.5 pr-3 tabular-nums">
                    {s.done} of {s.planned}
                  </td>
                  <td className="py-1.5 tabular-nums">{s.minutes || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {sections
        .filter((s) => r.notes[s.id] || (r.kind === "half_term" && "subjects" in s && (s.subjects === null || s.subjects.length > 0)))
        .map((s) => {
          const ls = r.kind === "half_term" && "subjects" in s ? done.filter((l) => sectionFor(l.subject) === s.id) : [];
          return (
            <Card key={s.id}>
              <CardTitle>{s.id === "voice" ? `${r.child.name}'s voice` : s.name}</CardTitle>
              {ls.length > 0 && (
                <ul className="mb-2 flex flex-col gap-1 text-sm">
                  {ls.map((l) => (
                    <li key={l.scheduledId}>
                      <span className="text-muted">{short(l.date)}</span> · {l.title}
                      {l.total ? <span className="text-muted"> ({l.right}/{l.total} right first go)</span> : null}
                    </li>
                  ))}
                </ul>
              )}
              {r.notes[s.id] && <p className="whitespace-pre-wrap">{r.notes[s.id]}</p>}
            </Card>
          );
        })}

      {r.kind === "week" && (
        <Card>
          <CardTitle>Daily log</CardTitle>
          {r.days.length === 0 && <p className="text-muted">Nothing planned or logged this week.</p>}
          <div className="flex flex-col gap-4">
            {r.days.map((d) => (
              <section key={d.date}>
                <h3 className="mb-1 flex flex-wrap items-center gap-2 font-bold">
                  {niceDate(d.date)} {moodBadge(d.checkIn)}
                </h3>
                {d.lessons.length > 0 && (
                  <table className="w-full text-left text-sm">
                    <tbody>
                      {d.lessons.map((l) => (
                        <tr key={l.scheduledId} className="border-t border-line">
                          <td className="w-32 py-1.5 pr-3">{subjectName(l.subject)}</td>
                          <td className="py-1.5 pr-3">{l.title}</td>
                          <td className="py-1.5 pr-3">
                            {STATUS[l.status] ?? l.status}
                            {l.total ? `, ${l.right}/${l.total} first go` : ""}
                          </td>
                          <td className="py-1.5">{moodBadge(l.mood)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {d.notes && <p className="mt-1 text-sm">{d.notes}</p>}
              </section>
            ))}
          </div>
        </Card>
      )}

      {r.secured.length > 0 && (
        <Card>
          <CardTitle>Curriculum</CardTitle>
          <ul className="flex flex-col gap-1 text-sm">
            {r.secured.map((s) => (
              <li key={s.code}>
                <Badge tone={s.status === "secure" ? "good" : "neutral"}>{s.status === "secure" ? "Secure" : "Taught"}</Badge> <span className="text-muted">{s.code}</span> {s.text}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.trouble.length > 0 && (
        <Card>
          <CardTitle>Worth another go</CardTitle>
          <p className="font-reading">{r.trouble.map((t) => t.item).join(" · ")}</p>
        </Card>
      )}

      {(r.reading.length > 0 || r.activities.length > 0) && (
        <div className="grid gap-5 md:grid-cols-2">
          {r.reading.length > 0 && (
            <Card>
              <CardTitle>Reading</CardTitle>
              <ul className="flex flex-col gap-1 text-sm">
                {r.reading.map((b, i) => (
                  <li key={i}>
                    <span className="text-muted">{short(b.readOn)}</span> · <span className="font-semibold">{b.title}</span>
                    {b.author ? ` (${b.author})` : ""} · {READING_MODES[b.mode as keyof typeof READING_MODES]}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {r.activities.length > 0 && (
            <Card>
              <CardTitle>Trips, clubs and activities</CardTitle>
              <ul className="flex flex-col gap-1 text-sm">
                {r.activities.map((a, i) => (
                  <li key={i}>
                    <span className="text-muted">{short(a.happenedOn)}</span> · <span className="font-semibold">{a.title}</span> · {ACTIVITY_KINDS[a.kind as keyof typeof ACTIVITY_KINDS]}
                    {a.minutes ? ` · ${a.minutes} min` : ""}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {r.evidence.length > 0 && (
        <Card>
          <CardTitle>Evidence</CardTitle>
          <ul className="grid grid-cols-3 gap-3 md:grid-cols-4">
            {r.evidence.map((e) => (
              <li key={e.id} className="text-xs">
                {e.mime.startsWith("image/") && e.mime !== "image/heic" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={evidenceUrl(e.id)} alt={e.caption ?? "Evidence"} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
                ) : (
                  <a href={evidenceUrl(e.id)} className="flex aspect-[4/3] items-center justify-center rounded-lg bg-surface-2 font-semibold">
                    PDF
                  </a>
                )}
                <p className="mt-1">
                  {short(e.date)} · {subjectName(e.subject)}
                  {e.caption ? `: ${e.caption}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </article>
  );
}

function NotesForm({ r }: { r: Report }) {
  const sections = r.kind === "week" ? WEEK_SECTIONS : REVIEW_SECTIONS;
  return (
    <Card className="print:hidden">
      <CardTitle>Your words</CardTitle>
      <p className="mb-4 text-sm text-muted">The record above writes itself from what you taught. Add a sentence or two of your own, like what clicked and what was hard. It&apos;s included when you print.</p>
      <ActionForm key={`${r.child.id} ${r.kind} ${r.from}`} action={saveReportNotes} submit="Save notes" className="flex flex-col gap-4" keep>
        <input type="hidden" name="childId" value={r.child.id} />
        <input type="hidden" name="kind" value={r.kind} />
        <input type="hidden" name="startsOn" value={r.from} />
        {sections.map((s) => (
          <div key={s.id} className="flex flex-col gap-1.5">
            <label htmlFor={`n-${s.id}`} className="font-semibold">
              {s.id === "voice" ? `${r.child.name}'s voice` : s.name}
            </label>
            <textarea id={`n-${s.id}`} name={`section_${s.id}`} rows={2} defaultValue={r.notes[s.id] ?? ""} maxLength={5000} className={inputStyles} />
          </div>
        ))}
      </ActionForm>
    </Card>
  );
}
