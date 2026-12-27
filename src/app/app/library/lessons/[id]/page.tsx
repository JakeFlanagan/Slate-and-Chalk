import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { lessons, objectives } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Card, CardTitle, buttonStyles, cx, linkStyles } from "@/components/ui";
import { activitySchema } from "@/activities/schema";
import { TYPE_NAME } from "@/activities/builder";
import { itemsOf } from "@/activities/items";
import { subjectColour, subjectName } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids } from "@/plan/kids";
import { DeleteLesson, PutOnDayForm } from "./forms";

export default async function LessonPage(props: PageProps<"/app/library/lessons/[id]">) {
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const ctx = await requireHousehold();
  const { l, kids, goals } = await withHousehold(ctx.householdId, async (tx) => {
    const l = (await tx.select().from(lessons).where(eq(lessons.id, id)))[0];
    const goals = l?.objectiveCodes.length ? await tx.select({ code: objectives.code, text: objectives.text }).from(objectives).where(inArray(objectives.code, l.objectiveCodes)) : [];
    return { l, kids: await activeKids(tx), goals: new Map(goals.map((g) => [g.code, g.text])) };
  });
  if (!l) notFound();
  const editable = canEdit(ctx.role);
  const acts = (l.activities as unknown[]).map((a) => activitySchema.safeParse(a)).filter((r) => r.success).map((r) => r.data!);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/app/library/lessons" className={cx(linkStyles, "mr-auto")}>
          All lessons
        </Link>
        {editable && (
          <>
            <Link href={`/app/library/lessons/new?from=${l.id}`} className={buttonStyles.secondary}>
              Make a copy
            </Link>
            {l.householdId !== null && (
              <Link href={`/app/library/lessons/${l.id}/edit`} className={buttonStyles.primary}>
                Edit
              </Link>
            )}
          </>
        )}
      </div>
      <Card style={{ borderTop: `6px solid ${subjectColour(l.subject)}` }} className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-muted">
          {subjectName(l.subject)}
          {l.alsoSubjects.length > 0 && ` · also ${l.alsoSubjects.map(subjectName).join(", ")}`}
          {l.minutes ? ` · ${l.minutes} min` : ""}
        </p>
        <h2 className="text-2xl font-bold">{l.title}</h2>
        {l.aim && (
          <p>
            <strong>Aim:</strong> {l.aim}
          </p>
        )}
        {l.needs && (
          <p>
            <strong>You&apos;ll need:</strong> {l.needs}
          </p>
        )}
        {l.warmUp && (
          <p>
            <strong>Warm-up:</strong> {l.warmUp}
          </p>
        )}
        {l.teacherNotes.map((n) => (
          <p key={n} className="text-muted">
            {n}
          </p>
        ))}
        {l.objectiveCodes.length > 0 && (
          <div className="mt-2">
            <h3 className="font-semibold">Curriculum goals it covers</h3>
            <ul className="list-disc pl-5 text-sm">
              {l.objectiveCodes.map((c) => (
                <li key={c}>{goals.get(c) ?? c}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>
      {editable && kids.length > 0 && !l.archived && (
        <Card>
          <CardTitle>When will you teach it?</CardTitle>
          <p className="mb-3 text-sm text-muted">Pick a day and it goes on that day&apos;s plan, ready to teach.</p>
          <PutOnDayForm lessonId={l.id} kids={kids.map((k) => ({ id: k.id, name: k.name }))} today={todayIn(ctx.settings.timezone)} />
          <p className="mt-3 text-sm text-muted">
            Teaching it as part of a topic? Add it to a unit under{" "}
            <Link href="/app/plan/units" className="underline">
              Plan → Units
            </Link>{" "}
            and the plan picks the day for you.
          </p>
        </Card>
      )}
      <h2 className="text-xl font-bold">What happens in this lesson</h2>
      <ol className="flex flex-col gap-3">
        {acts.map((a, i) => (
          <li key={a.id}>
            <Card className="flex flex-col gap-1.5 !p-4">
              <p className="flex flex-wrap items-baseline gap-2">
                <span className="tabular-nums text-muted">{i + 1}.</span>
                <span className="font-bold">{a.title}</span>
                <Badge>{TYPE_NAME[a.type]}</Badge>
              </p>
              {a.prompt && <p className="text-sm">For the child: {a.prompt}</p>}
              {a.teacher && <p className="text-sm text-muted">For you: {a.teacher}</p>}
              {itemsOf(a).length > 0 && (
                <p className="font-reading text-sm">
                  {itemsOf(a)
                    .slice(0, 16)
                    .map((x) => x.label)
                    .join(" · ")}
                  {itemsOf(a).length > 16 ? " …" : ""}
                </p>
              )}
            </Card>
          </li>
        ))}
      </ol>
      {editable && l.householdId !== null && <DeleteLesson lessonId={l.id} title={l.title} />}
    </div>
  );
}
