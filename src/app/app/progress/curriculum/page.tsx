import Link from "next/link";
import { and, eq, inArray } from "drizzle-orm";
import { days, lessons, objectiveStatus, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Card, NoChild, Notice, buttonStyles, chipStyles, cx, inputStyles, linkStyles, plural } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { subjectColour, subjectName } from "@/activities/subjects";
import { curriculumForChild, curriculumObjectives, listCurricula, stageForChild, stageName } from "@/curriculum/store";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids, pickChild } from "@/plan/kids";
import { setChildCurriculum } from "../actions";
import { StatusPicker } from "./status";

export default async function CurriculumTrackerPage(props: PageProps<"/app/progress/curriculum">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const all = await listCurricula(tx);
    const cur = await curriculumForChild(tx, child, ctx.settings.region);
    if (!cur) return { kids, child, all, cur: null, objs: [], statuses: [], taught: new Map<string, number>() };
    const objs = await curriculumObjectives(tx, cur.id);
    const statuses = objs.length
      ? await tx
          .select()
          .from(objectiveStatus)
          .where(and(eq(objectiveStatus.childId, child.id), inArray(objectiveStatus.objectiveId, objs.map((o) => o.id))))
      : [];
    const done = await tx
      .select({ codes: lessons.objectiveCodes })
      .from(scheduledLessons)
      .innerJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
      .innerJoin(days, eq(days.id, scheduledLessons.dayId))
      .where(and(eq(scheduledLessons.childId, child.id), eq(scheduledLessons.status, "done")));
    const taught = new Map<string, number>();
    for (const d of done) for (const c of d.codes) taught.set(c, (taught.get(c) ?? 0) + 1);
    return { kids, child, all, cur, objs, statuses, taught };
  });
  if (!data) return <NoChild />;
  const { kids, child, all, cur, objs, statuses, taught } = data;
  if (!cur) return <Notice>There&apos;s no curriculum to track yet. You can add one under Library.</Notice>;

  const statusOf = new Map(statuses.map((s) => [s.objectiveId, s]));
  const subjects = [...new Set(objs.map((o) => o.subject))];
  const subject = typeof sp.subject === "string" && subjects.includes(sp.subject) ? sp.subject : subjects[0];
  const stages = [...new Set(objs.map((o) => o.stage))];
  const stage = sp.stage === "all" ? null : typeof sp.stage === "string" && stages.includes(sp.stage) ? sp.stage : stageForChild(stages, child, cur.region);
  const shown = objs.filter((o) => o.subject === subject && (!stage || o.stage === stage));
  const strands = [...new Set(shown.map((o) => `${o.stage}|${o.strand ?? ""}`))];
  const base = `/app/progress/curriculum?child=${child.id}`;
  const statusIs = (id: string) => statusOf.get(id)?.status ?? "not_started";
  const secureHere = shown.filter((o) => statusIs(o.id) === "secure").length;
  const taughtHere = shown.filter((o) => statusIs(o.id) === "taught").length;
  const upNext = shown.find((o) => statusIs(o.id) === "not_started" && !taught.has(o.code)) ?? shown.find((o) => statusIs(o.id) === "not_started");
  const lessonFor = (o: { code: string; subject: string }) => `/app/library/lessons/new?objective=${encodeURIComponent(o.code)}&subject=${encodeURIComponent(o.subject)}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <ChildPicker kids={kids} current={child.id} base="/app/progress/curriculum" />
        <form
          action={async (fd: FormData) => {
            "use server";
            await setChildCurriculum(child.id, String(fd.get("curriculum")));
          }}
          className="flex w-full items-end gap-2 sm:ml-auto sm:w-auto"
        >
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold">
            Which set of goals
            <select name="curriculum" defaultValue={cur.id} disabled={!editable} className={cx(inputStyles, "py-1")}>
              {all.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {editable && all.length > 1 && <button className="min-h-11 rounded-xl border-2 border-accent px-4 text-sm font-semibold">Change</button>}
        </form>
      </div>
      <p className="max-w-3xl text-sm text-muted">
        These are the goals schools work towards. You don&apos;t have to follow them, but they&apos;re a handy checklist. Press <strong>Taught</strong> once
        you&apos;ve covered one, and <strong>Secure</strong> when {child.name} can do it without help, more than once.
      </p>

      <nav aria-label="Subjects" className="flex flex-wrap gap-2">
        {subjects.map((s) => {
          const list = objs.filter((o) => o.subject === s);
          const secure = list.filter((o) => statusOf.get(o.id)?.status === "secure").length;
          return (
            <Link
              key={s}
              href={`${base}&subject=${s}${typeof sp.stage === "string" ? `&stage=${encodeURIComponent(sp.stage)}` : ""}`}
              aria-current={s === subject ? "true" : undefined}
              className={chipStyles(s === subject)}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: subjectColour(s) }} />
              {subjectName(s)}
              <span className="tabular-nums text-xs">
                <span aria-hidden="true">
                  {secure}/{list.length}
                </span>
                <span className="sr-only">
                  , {secure} of {list.length} secure
                </span>
              </span>
            </Link>
          );
        })}
      </nav>

      {stages.length > 1 && (
        <nav aria-label="Stages" className="flex flex-wrap gap-2">
          {[null, ...stages].map((st) => (
            <Link
              key={st ?? "all"}
              href={`${base}&subject=${subject}&stage=${encodeURIComponent(st ?? "all")}`}
              aria-current={st === stage ? "true" : undefined}
              className={chipStyles(st === stage)}
            >
              {st ? stageName(st) : "All years"}
            </Link>
          ))}
        </nav>
      )}

      {shown.length === 0 ? (
        <Notice>There are no goals for {subjectName(subject)} at this stage. Try another stage above.</Notice>
      ) : (
        <Card className="flex flex-col gap-3">
          <p className="text-lg">
            <strong>{subjectName(subject)}:</strong> {secureHere} secure, {taughtHere} taught, {shown.length - secureHere - taughtHere} still to come.
          </p>
          <span className="flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
            <span className="bg-good" style={{ width: `${(secureHere / shown.length) * 100}%` }} />
            <span className="bg-highlight" style={{ width: `${(taughtHere / shown.length) * 100}%` }} />
          </span>
          {upNext ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 basis-64">
                <span className="block text-sm font-semibold text-muted">Next to teach</span>
                {upNext.text}
              </p>
              {editable && (
                <Link href={lessonFor(upNext)} className={buttonStyles.primary}>
                  Make a lesson for this
                </Link>
              )}
            </div>
          ) : (
            <p className="font-semibold text-good">Every goal here has been taught.</p>
          )}
        </Card>
      )}
      {strands.map((key) => {
        const [group, strand] = key.split("|");
        const list = shown.filter((o) => o.stage === group && (o.strand ?? "") === strand);
        return (
          <Card key={key}>
            <h2 className="mb-3 text-lg font-bold">
              {strand || subjectName(subject)} <span className="font-normal text-muted">· {stageName(group)}</span>
            </h2>
            <ul className="flex flex-col divide-y divide-line">
              {list.map((o) => {
                const st = statusOf.get(o.id);
                const n = taught.get(o.code) ?? 0;
                return (
                  <li key={o.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <span className="min-w-0 flex-1">
                      <span className="block">{o.text}</span>
                      <span className="flex flex-wrap gap-2 text-xs text-muted">
                        <span className="tabular-nums">{o.code}</span>
                        {!o.statutory && <span>optional, even in schools</span>}
                        {n > 0 && <Badge>{plural(n, "finished lesson")} on this</Badge>}
                        {st && st.status !== "not_started" && st.statusOn && <span>since {niceDate(st.statusOn, { day: "numeric", month: "short", year: "numeric" })}</span>}
                      </span>
                      {editable && (st?.status ?? "not_started") === "not_started" && (
                        <Link href={lessonFor(o)} aria-label={`Make a lesson: ${o.text}`} className={cx(linkStyles, "text-sm")}>
                          Make a lesson
                        </Link>
                      )}
                    </span>
                    <StatusPicker childId={child.id} objectiveId={o.id} status={st?.status ?? "not_started"} label={o.text} disabled={!editable} />
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
      {cur.licence && <p className="text-xs text-muted">{cur.licence}</p>}
    </div>
  );
}
