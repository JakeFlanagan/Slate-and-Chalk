import { asc } from "drizzle-orm";
import { blockTemplates } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Button, Card, CardTitle, NoChild } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { requireHousehold } from "@/lib/context";
import { canEdit } from "@/lib/roles";
import { activeKids, pickChild } from "@/plan/kids";
import { childTimetable } from "@/plan/planner";
import { ensureTemplates } from "@/plan/templates";
import { applyPreset, copyTimetable } from "../actions";
import { KEY_STAGE_NAME, keyStageOf, subjectRule } from "@/activities/requirements";
import { SUBJECT_IDS } from "@/activities/subjects";
import { WEEK_SUMMARY } from "@/plan/presets";
import { TimetableEditor } from "./editor";

export default async function TimetablePage(props: PageProps<"/app/plan/timetable">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    if (editable) await ensureTemplates(tx, ctx.householdId);
    const { slots, timetable } = await childTimetable(tx, ctx.householdId, child.id);
    const templates = await tx.select().from(blockTemplates).orderBy(asc(blockTemplates.sort), asc(blockTemplates.createdAt));
    return { kids, child, slots, templates, hours: { start: timetable?.dayStart?.slice(0, 5) ?? "08:00", end: timetable?.dayEnd?.slice(0, 5) ?? "15:00" } };
  });
  if (!data) return <NoChild />;
  const { kids, child, slots, templates, hours } = data;
  const ks = keyStageOf(child, undefined, ctx.settings.region);
  const tiers = Object.fromEntries(SUBJECT_IDS.map((s) => [s, subjectRule(ctx.settings.region, ks, s)]));

  return (
    <div className="flex flex-col gap-5">
      <ChildPicker kids={kids} current={child.id} base="/app/plan/timetable" />
      <p className="max-w-3xl text-muted">
        {child.name}&apos;s week. Units fill the lesson blocks for their subject, in order. Breaks and routines show on the day&apos;s schedule. Every change
        re-plans the calendar from today.
      </p>
      {slots.length === 0 && editable && (
        <Card className="flex flex-col gap-3">
          <CardTitle>Start from a suggested week for {KEY_STAGE_NAME[ks]}</CardTitle>
          <p className="text-sm text-muted">
            {WEEK_SUMMARY[ks]} Or build it yourself by dragging blocks onto the week.
          </p>
          <div className="flex flex-wrap gap-3">
            <form action={applyPreset.bind(null, child.id)}>
              <Button type="submit">Use the suggested week</Button>
            </form>
            {kids
              .filter((k) => k.id !== child.id)
              .map((k) => (
                <form key={k.id} action={copyTimetable.bind(null, k.id, child.id)}>
                  <Button type="submit" variant="secondary">
                    Copy {k.name}&apos;s
                  </Button>
                </form>
              ))}
          </div>
        </Card>
      )}
      {slots.length > 0 && editable && (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold underline">Start again from the suggested {KEY_STAGE_NAME[ks]} week</summary>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="text-muted">This replaces {child.name}&apos;s whole week, including blocks you&apos;ve added.</span>
            <ConfirmForm ask="Replace the whole week with the suggested one?" action={applyPreset.bind(null, child.id)}>
              <Button type="submit" variant="danger">
                Replace the week
              </Button>
            </ConfirmForm>
          </div>
        </details>
      )}
      <TimetableEditor
        key={child.id}
        childId={child.id}
        childName={child.name}
        canEdit={editable}
        tiers={tiers}
        hours={hours}
        keyStage={KEY_STAGE_NAME[ks]}
        slots={slots.map((s) => ({
          id: s.id,
          weekday: s.weekday,
          startsAt: s.startsAt.slice(0, 5),
          minutes: s.minutes,
          kind: s.kind,
          subject: s.subject,
          label: s.label,
          colour: s.colour,
          alsoSubjects: s.alsoSubjects,
        }))}
        templates={templates.map((t) => ({ id: t.id, kind: t.kind, subject: t.subject, label: t.label, minutes: t.minutes, colour: t.colour, alsoSubjects: t.alsoSubjects }))}
      />
    </div>
  );
}
