import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmForm } from "@/components/confirm-form";
import { Badge, Button, Card, CardTitle, buttonStyles, cx, iconButton, inputStyles, linkStyles, plural } from "@/components/ui";
import { SUBJECT_COLOURS as SUBJECT_COLOUR } from "@/activities/subjects";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids } from "@/plan/kids";
import { SUBJECT_LABEL, loadYears } from "@/plan/planner";
import { unitDetail } from "@/plan/units";
import { addLessonToUnit, deleteUnit, moveUnitLesson, removeUnitLesson, unassign } from "../../actions";
import { AssignForm } from "../forms";

export default async function UnitPage(props: PageProps<"/app/plan/units/[id]">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const today = todayIn(ctx.settings.timezone);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const d = await unitDetail(tx, id);
    return d ? { ...d, kids: await activeKids(tx), years: await loadYears(tx) } : null;
  });
  if (!data) notFound();
  const { unit, lessons, library, assignments, kids, years } = data;
  const inUnit = new Set(lessons.map((l) => l.lesson.id));
  const addable = library.filter((l) => !inUnit.has(l.id));
  const terms = years.flatMap((y) => y.terms.filter((t) => t.kind !== "holiday" && t.endsOn >= today).map((t) => ({ name: t.name, startsOn: t.startsOn })));
  const d = (x?: string) => (x ? niceDate(x, { weekday: "short", day: "numeric", month: "short" }) : "");

  const assign = <AssignForm unitId={unit.id} kids={kids.map((k) => ({ id: k.id, name: k.name }))} today={today} terms={terms} />;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/app/plan/units" className={linkStyles}>
          All units
        </Link>
        <h2 className="mt-2 text-2xl font-bold" style={{ borderLeft: `6px solid ${SUBJECT_COLOUR[unit.subject] ?? SUBJECT_COLOUR.other}`, paddingLeft: 10 }}>
          {unit.title}
        </h2>
        <p className="text-muted">
          {SUBJECT_LABEL[unit.subject]}, {plural(lessons.length, "lesson")}
        </p>
        {unit.description && <p className="mt-2 max-w-3xl">{unit.description}</p>}
      </div>

      <Card>
        <CardTitle>1. Lessons, in the order you&apos;ll teach them</CardTitle>
        {lessons.length === 0 && <p className="mb-4 text-muted">No lessons yet. Make the first one, then add more until the topic feels covered.</p>}
        <ol className="mb-5 flex flex-col divide-y divide-line">
          {lessons.map((l, i) => (
            <li key={l.position} className="flex flex-wrap items-center gap-3 py-2">
              <span className="w-7 text-right tabular-nums text-muted">{i + 1}</span>
              <span className="min-w-0 flex-1 basis-48">
                <Link href={`/app/library/lessons/${l.lesson.id}`} className={linkStyles}>
                  {l.lesson.title}
                </Link>
                {l.lesson.aim && <span className="block text-sm text-muted">{l.lesson.aim}</span>}
              </span>
              <span className="hidden text-sm text-muted sm:inline">{plural(l.lesson.activities.length, "activity", "activities")}</span>
              {editable && (
                <span className="ml-auto flex gap-1">
                  <form action={moveUnitLesson.bind(null, unit.id, l.position, -1)}>
                    <button disabled={i === 0} aria-label={`Move ${l.lesson.title} earlier`} className={iconButton}>
                      ↑
                    </button>
                  </form>
                  <form action={moveUnitLesson.bind(null, unit.id, l.position, 1)}>
                    <button disabled={i === lessons.length - 1} aria-label={`Move ${l.lesson.title} later`} className={iconButton}>
                      ↓
                    </button>
                  </form>
                  <form action={removeUnitLesson.bind(null, unit.id, l.position)}>
                    <button aria-label={`Remove ${l.lesson.title}`} className={cx(iconButton, "text-bad")}>
                      ✕
                    </button>
                  </form>
                </span>
              )}
            </li>
          ))}
        </ol>
        {editable && (
          <Link href={`/app/library/lessons/new?unit=${unit.id}`} className={cx(lessons.length ? buttonStyles.secondary : buttonStyles.primary, "mb-5")}>
            Make a new lesson for this unit
          </Link>
        )}
        {editable && addable.length > 0 && (
          <form action={addLessonToUnit.bind(null, unit.id)} className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-0 flex-1 basis-64 flex-col gap-1 font-semibold">
              Or add one you already have
              <select name="lessonId" className={inputStyles}>
                {addable.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="secondary">
              Add
            </Button>
          </form>
        )}
      </Card>

      <Card>
        <CardTitle>2. When will you start?</CardTitle>
        {assignments.length === 0 ? (
          <p className="mb-4 text-muted">
            {lessons.length === 0 ? "Add at least one lesson first, then choose a start date here." : "Choose a start date and the lessons go on the calendar in order, wherever the timetable has this subject."}
          </p>
        ) : (
          <ul className="mb-5 flex flex-col divide-y divide-line">
            {assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="h-3 w-3 rounded-full" style={{ background: a.colour }} />
                <span className="font-semibold">{a.childName}</span>
                <span className="text-sm text-muted">from {d(a.startsOn)}</span>
                <Badge tone={a.planned === 0 && (a.done ?? 0) > 0 ? "good" : "neutral"}>
                  {a.done ?? 0} of {(a.done ?? 0) + (a.planned ?? 0)} done
                </Badge>
                {a.next && <span className="text-sm">next {d(a.next)}</span>}
                {a.last && <span className="text-sm text-muted">ends {d(a.last)}</span>}
                {editable && (
                  <ConfirmForm ask="Take this unit off the calendar? Lessons already taught stay on the record." action={unassign.bind(null, a.id)} className="ml-auto">
                    <Button variant="ghost" type="submit" className="px-2 text-sm underline">
                      Take off the calendar
                    </Button>
                  </ConfirmForm>
                )}
              </li>
            ))}
          </ul>
        )}
        {editable && kids.length > 0 && lessons.length > 0 && assignments.length === 0 && assign}
        {editable && kids.length > 0 && lessons.length > 0 && assignments.length > 0 && (
          <details>
            <summary className="py-2.5 font-semibold">Teach it again, or to another child</summary>
            <div className="pt-2">{assign}</div>
          </details>
        )}
      </Card>

      {editable && (
        <ConfirmForm ask="Delete this unit? Lessons already taught stay on the record." action={deleteUnit.bind(null, unit.id)} className="self-end">
          <Button variant="ghost" type="submit" className="text-bad underline">
            Delete this unit
          </Button>
        </ConfirmForm>
      )}
    </div>
  );
}
