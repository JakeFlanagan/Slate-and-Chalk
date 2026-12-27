import Link from "next/link";
import { Button, Card, CardTitle, Field, Notice, buttonStyles, inputStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { KEY_STAGE_NAME } from "@/activities/requirements";
import { activeKids } from "@/plan/kids";
import { readChoice } from "@/planning/choice";
import { gatherPack, packYear } from "@/planning/data";
import { schoolYearStarting, yearName } from "@/planning/year";
import { ImportForm } from "../../teach/client";

const IN_THE_PACK = [
  ["Planning guide", "Word", "How to plan a year, a month, a week and a lesson. Has your dates, their curriculum, the law and what schools expect at this age."],
  ["Planning workbook", "Excel", "A row ready for every lesson, plus sheets for the year, month and week. Drop-down lists, worked examples and a list of things to get. Loads back in here."],
  ["Blank planners", "Word", "Pages to print and fill in by hand, for year, month, week and lesson plans, and for looking back at how it went."],
  ["For a helper", "Plain text and CSV", "Everything again in simple files, for a tutor, a relative or whatever else you plan with."],
];

export default async function PackPage(props: PageProps<"/app/plan/pack">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const today = todayIn(ctx.settings.timezone);
  const region = ctx.settings.region;
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const choice = readChoice(kids, (k) => (typeof sp[k] === "string" ? sp[k] : null), region, today);
    if (!choice) return null;
    const now = schoolYearStarting(today);
    return { kids, choice, now, years: [await packYear(tx, now), await packYear(tx, now + 1)], pack: await gatherPack(tx, ctx.householdId, choice) };
  });
  if (!data)
    return (
      <Card className="max-w-2xl">
        <CardTitle>Planning pack</CardTitle>
        <p className="mb-4">A planning pack is made for one child, from their age and school year. Add your child first.</p>
        <Link href="/app/settings" className={buttonStyles.primary}>
          Add a child
        </Link>
      </Card>
    );
  const { kids, choice, now, years, pack } = data;
  const terms = pack.year.terms.filter((t) => t.kind !== "holiday" && t.endsOn >= today);
  const spaces = pack.spaces.filter((s) => !s.written).length;
  const written = pack.spaces.length - spaces;
  const days = new Set(pack.spaces.map((s) => s.date)).size;
  const goals = pack.goals.filter((g) => g.thisYear).length;
  const usual = readChoice([choice.child], (k) => (k === "start" ? String(choice.yearStart) : null), region, today)!.yearNumber;
  const short = (d: string) => niceDate(d, { day: "numeric", month: "short" });

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        Everything you need to plan {choice.child.name}&apos;s lessons, in one download. Fill it in on your computer, on paper, or with someone&apos;s help, then load it back and
        the lessons go into the calendar.
      </p>
      <ChildPicker kids={kids} current={choice.child.id} base="/app/plan/pack" />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>1. Make the pack</CardTitle>
          <form id="pack" method="get" className="flex flex-col gap-4">
            <input type="hidden" name="child" value={choice.child.id} />
            <input type="hidden" name="usual" value={usual} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="School year" name="start">
                <select id="start" name="start" defaultValue={choice.yearStart} className={inputStyles}>
                  {years.map((y, i) => (
                    <option key={y.label} value={now + i}>
                      {y.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Working at" name="year" hint="Choose a younger or older year if it suits them better.">
                <select id="year" name="year" key={`${choice.child.id}${choice.yearStart}`} defaultValue={choice.yearNumber} className={inputStyles}>
                  {Array.from({ length: 12 }, (_, n) => (
                    <option key={n} value={n}>
                      {yearName(region, n)} (age {n + 4} to {n + 5})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="How much" name="term" hint="One half-term is plenty to start with.">
                <select id="term" name="term" defaultValue={choice.termName ?? ""} className={inputStyles}>
                  <option value="">{pack.year.startsOn < today ? "The rest of the year" : "The whole year"}</option>
                  {terms.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({short(t.startsOn)} to {short(t.endsOn)})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="name" value="1" defaultChecked={choice.withName} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" />
              <span>
                <span className="font-semibold">Put {choice.child.name}&apos;s name in it</span>
                <span className="block text-sm text-muted">Leave this empty if you&apos;ll share the pack.</span>
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="secondary">
                Update
              </Button>
              <p className="text-sm text-muted">Shows the new numbers. The download always uses what you&apos;ve chosen here.</p>
            </div>
          </form>
        </Card>
        <Card className="flex flex-col gap-4">
          <CardTitle className="mb-0!">2. Download it</CardTitle>
          <dl className="grid grid-cols-2 gap-3">
            {[
              [`${yearName(region, choice.yearNumber)}`, `${KEY_STAGE_NAME[pack.keyStage]}, ${pack.year.label}`],
              [String(days), `teaching days, ${short(pack.period.from)} to ${short(pack.period.to)}`],
              [String(spaces), `lessons to fill${written ? `, ${written} already planned` : ""}`],
              [String(goals), "curriculum goals for this year"],
            ].map(([big, small]) => (
              <div key={small} className="flex flex-col-reverse justify-end rounded-xl bg-surface-2 p-3">
                <dt className="text-sm text-muted">{small}</dt>
                <dd className="text-2xl font-bold">{big}</dd>
              </div>
            ))}
          </dl>
          {spaces === 0 && <Notice>There are no empty lesson spaces in that time. Choose another half-term, or check the timetable.</Notice>}
          {(pack.year.typical || pack.slotsSuggested) && (
            <Notice>
              {pack.year.typical && (
                <span className="block">
                  Uses typical term dates, because <Link className="underline" href="/app/plan/year">{pack.year.label} isn&apos;t set up yet</Link>.
                </span>
              )}
              {pack.slotsSuggested && (
                <span className="block">
                  Uses a suggested week, because {choice.child.name} has <Link className="underline" href={`/app/plan/timetable?child=${choice.child.id}`}>no timetable yet</Link>.
                </span>
              )}
            </Notice>
          )}
          <Button type="submit" form="pack" formAction="/api/export/pack" className="self-start">
            Download the planning pack
          </Button>
          <p className="text-sm text-muted">A zip file. Open it, then drag the folder inside somewhere you&apos;ll find it.</p>
        </Card>
      </div>
      {canEdit(ctx.role) && (
        <Card>
          <CardTitle>3. Load it back in</CardTitle>
          <p className="mb-4 max-w-3xl text-muted">
            Load it as often as you like. New lessons are added, and lessons already in the app are left as they are. If anything needs fixing, you&apos;ll be told which row.
          </p>
          <ImportForm
            kids={kids.map((k) => ({ id: k.id, name: k.name }))}
            childId={choice.child.id}
            today={today}
            dateLabel="Start from"
            dateHint="Only for lessons with no half-term."
            showScreen={false}
            fileLabel="Your filled-in workbook"
            fileHint="The Excel workbook (.xlsx), or the lessons saved as .csv."
            workbook
          />
        </Card>
      )}
      <Card>
        <CardTitle>What&apos;s inside</CardTitle>
        <ul className="grid gap-4 md:grid-cols-2">
          {IN_THE_PACK.map(([name, kind, text]) => (
            <li key={name}>
              <h3 className="font-bold">
                {name} <span className="font-normal text-muted">({kind})</span>
              </h3>
              <p className="text-sm">{text}</p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
