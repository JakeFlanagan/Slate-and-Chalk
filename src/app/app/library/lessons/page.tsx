import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { lessons, unitLessons, units } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, EmptyState, buttonStyles, chipStyles, inputStyles, plural } from "@/components/ui";
import { SUBJECT_IDS, subjectColour, subjectName } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { canEdit } from "@/lib/roles";

const BATCH = 60;

export default async function LessonsLibrary(props: PageProps<"/app/library/lessons">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const rows = await withHousehold(ctx.householdId, async (tx) => {
    const ls = await tx.select().from(lessons).where(eq(lessons.archived, false)).orderBy(asc(lessons.subject), asc(lessons.title));
    const inUnits = await tx.select({ lessonId: unitLessons.lessonId, unit: units.title }).from(unitLessons).innerJoin(units, eq(units.id, unitLessons.unitId));
    const byLesson = Map.groupBy(inUnits, (u) => u.lessonId);
    return ls.map((l) => ({ ...l, units: (byLesson.get(l.id) ?? []).map((u) => u.unit) }));
  });
  const subjects = SUBJECT_IDS.filter((s) => rows.some((r) => r.subject === s));
  const subject = typeof sp.subject === "string" && subjects.includes(sp.subject as (typeof subjects)[number]) ? sp.subject : null;
  const find = (typeof sp.find === "string" ? sp.find : "").trim().slice(0, 80);
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const found = rows.filter((r) => {
    const text = [r.title, r.aim, ...r.units].join(" ").toLowerCase();
    return (!subject || r.subject === subject) && words.every((w) => text.includes(w));
  });
  const limit = Math.min(Math.max(Number(sp.show) || BATCH, BATCH), 10_000);
  const shown = found.slice(0, limit);
  const href = (more: { subject?: string | null; show?: number }) => {
    const q = new URLSearchParams();
    const s = more.subject === undefined ? subject : more.subject;
    if (s) q.set("subject", s);
    if (find) q.set("find", find);
    if (more.show) q.set("show", String(more.show));
    return `/app/library/lessons${q.size ? `?${q}` : ""}`;
  };
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
      <p className="max-w-3xl text-sm text-muted">
        Every lesson you&apos;ve made or loaded. To teach several on the same topic, group them into a unit under{" "}
        <Link className="underline" href="/app/plan/units">
          Plan → Units
        </Link>
        .
      </p>
      {canEdit(ctx.role) && rows.length > 0 && (
        <Link href="/app/library/lessons/new" className={buttonStyles.primary}>
          Make a lesson
        </Link>
      )}
      </div>
      {rows.length > 0 && (
        <form role="search" className="flex flex-wrap items-end gap-3">
          {subject && <input type="hidden" name="subject" value={subject} />}
          <label className="min-w-0 flex-1 sm:max-w-md">
            <span className="mb-1.5 block text-sm font-semibold">Find a lesson</span>
            <input key={find} name="find" type="search" defaultValue={find} placeholder="Fractions, Vikings, poems" className={inputStyles} />
          </label>
          <Button type="submit" variant="secondary">
            Find
          </Button>
        </form>
      )}
      {rows.length > 0 && <nav aria-label="Subjects" className="flex flex-wrap gap-2">
        <Link href={href({ subject: null })} aria-current={!subject ? "true" : undefined} className={chipStyles(!subject)}>
          All ({rows.length})
        </Link>
        {subjects.map((s) => (
          <Link
            key={s}
            href={href({ subject: s })}
            aria-current={s === subject ? "true" : undefined}
            className={chipStyles(s === subject)}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: subjectColour(s) }} />
            {subjectName(s)}
          </Link>
        ))}
      </nav>}
      {rows.length > 0 && shown.length === 0 ? (
        <p>
          No lessons match &quot;{find}&quot;.{" "}
          <Link href="/app/library/lessons" className="font-semibold underline">
            See all lessons
          </Link>
        </p>
      ) : shown.length === 0 ? (
        <EmptyState
          title="No lessons yet"
          action={
            canEdit(ctx.role) && (
              <>
                <Link href="/app/library/lessons/new" className={buttonStyles.primary}>
                  Make your first lesson
                </Link>
                <Link href="/app/plan/import" className={buttonStyles.ghost}>
                  I have a file to load
                </Link>
              </>
            )
          }
        >
          <p>Lessons you make are kept here, so you can teach them again or use them with another child.</p>
          <p>Start small: one idea, a few short activities, about 15 minutes.</p>
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((l) => (
            <li key={l.id}>
              <Link href={`/app/library/lessons/${l.id}`} className="card flex h-full flex-col gap-1.5 p-4 hover:outline hover:outline-2 hover:outline-line" style={{ borderLeft: `6px solid ${subjectColour(l.subject)}` }}>
                <span className="text-sm font-semibold text-muted">
                  {subjectName(l.subject)}
                  {l.alsoSubjects.length > 0 && ` · also ${l.alsoSubjects.map(subjectName).join(", ")}`}
                </span>
                <span className="font-bold">{l.title}</span>
                {l.aim && <span className="text-sm text-muted">{l.aim}</span>}
                <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  <Badge>{plural((l.activities as unknown[]).length, "activity", "activities")}</Badge>
                  {l.units.map((u) => (
                    <Badge key={u}>{u}</Badge>
                  ))}
                  {l.householdId === null && <Badge>built in</Badge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown.length && (
        <p className="flex flex-wrap items-center gap-4 text-sm text-muted">
          Showing {shown.length} of {found.length}.
          <Link href={href({ show: limit + BATCH })} scroll={false} className={buttonStyles.secondary}>
            Show more
          </Link>
        </p>
      )}
    </div>
  );
}
