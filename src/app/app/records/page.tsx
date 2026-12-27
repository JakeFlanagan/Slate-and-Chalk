import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { evidence, lessons, scheduledLessons } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Button, Card, CardTitle, NoChild, Notice, chipStyles, inputStyles } from "@/components/ui";
import { ChildPicker } from "@/components/tabs";
import { SUBJECT_IDS, subjectColour, subjectName } from "@/activities/subjects";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { evidenceUrl } from "@/lib/days";
import { canEdit } from "@/lib/roles";
import { activeKids, pickChild } from "@/plan/kids";
import { deleteEvidence, updateEvidence } from "./actions";
import { EvidenceUpload } from "./upload";

export default async function EvidencePage(props: PageProps<"/app/records">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const data = await withHousehold(ctx.householdId, async (tx) => {
    const kids = await activeKids(tx);
    const child = pickChild(kids, sp.child);
    if (!child) return null;
    const rows = await tx
      .select({ e: evidence, lessonSubject: lessons.subject, lessonTitle: lessons.title })
      .from(evidence)
      .leftJoin(scheduledLessons, eq(scheduledLessons.id, evidence.scheduledLessonId))
      .leftJoin(lessons, eq(lessons.id, scheduledLessons.lessonId))
      .where(and(eq(evidence.childId, child.id)))
      .orderBy(desc(evidence.takenOn), desc(evidence.createdAt));
    return { kids, child, rows: rows.map((r) => ({ ...r.e, subject: r.e.subject ?? r.lessonSubject, lessonTitle: r.lessonTitle })) };
  });
  if (!data) return <NoChild />;
  const { kids, child, rows } = data;
  const edit = canEdit(ctx.role);
  const subjects = SUBJECT_IDS.filter((s) => rows.some((r) => r.subject === s));
  const subject = typeof sp.subject === "string" && subjects.includes(sp.subject as never) ? sp.subject : null;
  const shown = subject ? rows.filter((r) => r.subject === subject) : rows;
  const months = [...new Set(shown.map((r) => r.takenOn.slice(0, 7)))];
  const base = `/app/records?child=${child.id}`;

  return (
    <div className="flex flex-col gap-6">
      <ChildPicker kids={kids} current={child.id} base="/app/records" />
      {edit && (
        <Card>
          <CardTitle>Add evidence</CardTitle>
          <p className="mb-4 text-sm text-muted">Evidence means proof of learning: photos of work, trips or models. Two or three a week is plenty.</p>
          <EvidenceUpload childId={child.id} today={todayIn(ctx.settings.timezone)} subjects={SUBJECT_IDS.map((s) => ({ id: s, name: subjectName(s) }))} />
        </Card>
      )}
      {rows.length > 0 && <nav aria-label="Subjects" className="flex flex-wrap gap-2">
        <Link href={base} aria-current={!subject ? "true" : undefined} className={chipStyles(!subject)}>
          All ({rows.length})
        </Link>
        {subjects.map((s) => (
          <Link
            key={s}
            href={`${base}&subject=${s}`}
            aria-current={s === subject ? "true" : undefined}
            className={chipStyles(s === subject)}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: subjectColour(s) }} />
            {subjectName(s)} ({rows.filter((r) => r.subject === s).length})
          </Link>
        ))}
      </nav>}
      {shown.length === 0 && <Notice>Nothing saved yet. Add a photo of a drawing, a page of writing or something they built. Photos taken during lessons appear here on their own.</Notice>}
      {months.map((m) => (
        <section key={m} className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{niceDate(`${m}-01`, { month: "long", year: "numeric" })}</h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {shown
              .filter((r) => r.takenOn.startsWith(m))
              .map((r) => (
                <li key={r.id} className="card flex flex-col overflow-hidden" style={{ borderTop: `5px solid ${subjectColour(r.subject)}` }}>
                  <a href={evidenceUrl(r.id)} target="_blank" rel="noreferrer" className="block aspect-[4/3] bg-surface-2">
                    {r.mime.startsWith("image/") && r.mime !== "image/heic" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={evidenceUrl(r.id)} alt={r.caption ?? `${subjectName(r.subject)} evidence`} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-sm font-semibold text-muted">{r.mime === "application/pdf" ? "PDF: open" : "Open file"}</span>
                    )}
                  </a>
                  <div className="flex flex-1 flex-col gap-1 p-3 text-sm">
                    <span className="font-semibold">{r.caption ?? r.lessonTitle ?? "Photo"}</span>
                    <span className="text-muted">
                      {niceDate(r.takenOn, { weekday: "short", day: "numeric", month: "short" })} · {subjectName(r.subject)}
                    </span>
                    {edit && (
                      <details className="mt-auto pt-1">
                        <summary className="py-3 text-muted">Edit</summary>
                        <form action={updateEvidence} className="mt-2 flex flex-col gap-2">
                          <input type="hidden" name="id" value={r.id} />
                          <label className="sr-only" htmlFor={`cap-${r.id}`}>
                            Caption
                          </label>
                          <input id={`cap-${r.id}`} name="caption" defaultValue={r.caption ?? ""} placeholder="Caption" className={inputStyles} />
                          <select name="subject" defaultValue={r.subject ?? ""} className={inputStyles} aria-label="Change subject">
                            <option value="">No subject</option>
                            {SUBJECT_IDS.map((s) => (
                              <option key={s} value={s}>
                                {subjectName(s)}
                              </option>
                            ))}
                          </select>
                          <input type="date" name="takenOn" required defaultValue={r.takenOn} className={inputStyles} aria-label="Change date" />
                          <div className="flex gap-2">
                            <Button type="submit" variant="secondary">
                              Save
                            </Button>
                          </div>
                        </form>
                        <ConfirmForm ask="Delete this evidence? The file goes too, and it can't be undone." action={deleteEvidence} className="mt-2">
                          <input type="hidden" name="id" value={r.id} />
                          <Button type="submit" variant="danger">
                            Delete
                          </Button>
                        </ConfirmForm>
                      </details>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
