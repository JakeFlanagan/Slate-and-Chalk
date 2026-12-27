"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { FIELDS, TYPE_BLURB, TYPE_NAME, boxProblem, fromBoxes, toBoxes, type Boxes } from "@/activities/builder";
import { ActivityPreview } from "@/activities/preview";
import { activitySchema, describePackErrors, type Activity, type ActivityType, type Lesson, type Subject } from "@/activities/schema";
import { SUBJECT_IDS, SUBJECT_NAMES, subjectColour } from "@/activities/subjects";
import { Button, Card, CardTitle, Field, Notice, buttonStyles, cx, iconButton, inputStyles } from "@/components/ui";
import { addLessonToUnit } from "../../plan/actions";
import { saveLessonAction } from "./actions";

export type Objective = { code: string; text: string; subject: string; stage: string };
type Start = { subject?: Subject; goal?: { code: string; text: string }; unit?: { id: string; title: string }; unknownGoal: boolean };
type Draft = { id: string; type: ActivityType; title: string; prompt: string; teacher: string; boxes: Boxes; raw?: Activity };
type Details = { subject: Subject; title: string; aim: string; needs: string; warmUp: string; notes: string; minutes: string; also: Subject[]; objectives: string[] };

const smallButton = iconButton;

const GROUPS: { name: string; types: ActivityType[] }[] = [
  { name: "Show and talk", types: ["info", "talk", "flash"] },
  { name: "Reading and spelling", types: ["words", "sentences", "timer", "spell"] },
  { name: "Maths and quizzes", types: ["pad", "numberline", "choose", "sort"] },
  { name: "Writing, drawing and doing", types: ["paper", "draw", "pick", "challenge"] },
];

const ALONE: Partial<Record<Subject, ActivityType>> = { phonics: "words", reading: "sentences", maths: "pad", writing: "paper", art: "draw" };
const shape = (subject: Subject): { type: ActivityType; title: string; teacher: string }[] => [
  { type: "info", title: "Watch me", teacher: "Show it first. Say out loud what you're doing and why." },
  { type: "talk", title: "Let's do it together", teacher: "Do a few with them. Help as much as they need." },
  { type: ALONE[subject] ?? "draw", title: "Your turn", teacher: "Let them try alone. Wait before you help." },
  { type: "choose", title: "What do you remember?", teacher: "Two or three quick questions. If they're unsure, do this lesson again another day." },
];

function toDraft(a: Activity): Draft {
  return { id: a.id, type: a.type, title: a.title, prompt: a.prompt ?? "", teacher: a.teacher ?? "", boxes: toBoxes(a), raw: a };
}

function build(d: Draft): { activity?: Activity; problem?: string } {
  if (!d.title.trim()) return { problem: "Give this activity a title." };
  const before = d.raw && toBoxes(d.raw);
  const untouched = d.raw && before && Object.keys(before).every((k) => before[k] === d.boxes[k]);
  if (!untouched) {
    const problem = boxProblem(d.type, d.boxes);
    if (problem) return { problem };
  }
  const r = activitySchema.safeParse({
    ...d.raw,
    ...(untouched ? {} : fromBoxes(d.type, d.boxes)),
    id: d.id,
    type: d.type,
    title: d.title,
    prompt: d.prompt.trim() || undefined,
    teacher: d.teacher.trim() || undefined,
  });
  return r.success ? { activity: r.data } : { problem: describePackErrors(r.error)[0] };
}

export function LessonBuilder({ id, lesson, objectives, childName, start }: { id: string | null; lesson: Lesson | null; objectives: Objective[]; childName: string; start?: Start }) {
  const router = useRouter();
  const [details, setDetails] = useState<Details>({
    subject: lesson?.subject ?? start?.subject ?? "maths",
    title: lesson?.title ?? "",
    aim: lesson?.aim ?? start?.goal?.text ?? "",
    needs: lesson?.needs ?? "",
    warmUp: lesson?.warmUp ?? "",
    notes: lesson?.teacherNotes.join("\n\n") ?? "",
    minutes: lesson ? (lesson.minutes ? String(lesson.minutes) : "") : "20",
    also: lesson?.also ?? [],
    objectives: lesson?.objectives ?? (start?.goal ? [start.goal.code] : []),
  });
  const [drafts, setDrafts] = useState<Draft[]>(() => lesson?.activities.map(toDraft) ?? []);
  const [open, setOpen] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saveProblem, setSaveProblem] = useState(false);
  const [saving, startSaving] = useTransition();
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (patch: Partial<Details>) => {
    setDetails((d) => ({ ...d, ...patch }));
    setDirty(true);
  };
  const changeDrafts = (next: Draft[]) => {
    setDrafts(next);
    setDirty(true);
  };
  const edit = (i: number, patch: Partial<Draft>) => changeDrafts(drafts.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const freshId = () => {
    let n = drafts.length + 1;
    while (drafts.some((d) => d.id === `a${n}`)) n++;
    return `a${n}`;
  };
  const emptyBoxes = (type: ActivityType) =>
    Object.fromEntries(FIELDS[type].map((f) => [f.name, f.kind === "check" ? "yes" : f.kind === "number" || f.name === "detail" || f.name === "checklist" ? (f.example ?? "") : ""]));
  const add = (type: ActivityType) => {
    changeDrafts([...drafts, { id: freshId(), type, title: TYPE_NAME[type].replace(/ \(.*\)/, ""), prompt: "", teacher: "", boxes: emptyBoxes(type) }]);
    setOpen(drafts.length);
  };
  const addShape = () => {
    changeDrafts(shape(details.subject).map((s, i) => ({ ...s, id: `a${i + 1}`, prompt: "", boxes: emptyBoxes(s.type) })));
    setOpen(0);
  };
  const move = (i: number, dir: -1 | 1) => {
    const next = [...drafts];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    changeDrafts(next);
    setOpen(i + dir);
  };

  const built = useMemo(() => drafts.map(build), [drafts]);
  const current = drafts[open];
  const shown = built[open]?.activity;
  const draftLesson: Lesson = {
    subject: details.subject,
    title: details.title.trim(),
    aim: details.aim.trim() || undefined,
    needs: details.needs.trim() || undefined,
    warmUp: details.warmUp.trim() || undefined,
    teacherNotes: details.notes.split(/\n\s*\n/).map((n) => n.trim()).filter(Boolean),
    minutes: details.minutes ? Number(details.minutes) : undefined,
    also: details.also.filter((s) => s !== details.subject),
    objectives: details.objectives,
    activities: built.flatMap((b) => (b.activity ? [b.activity] : [])),
  };

  const save = () => {
    const problems = [
      ...(details.title.trim() ? [] : ["Give the lesson a title."]),
      ...(details.minutes && !(Number(details.minutes) >= 1 && Number(details.minutes) <= 240) ? ["Minutes should be between 1 and 240."] : []),
      ...(drafts.length ? [] : ["Add at least one activity."]),
      ...built.flatMap((b, i) => (b.problem ? [`Activity ${i + 1}, ${drafts[i].title || "no title"}: ${b.problem}`] : [])),
    ];
    setErrors(problems);
    setSaveProblem(problems.length > 0);
    if (problems.length) {
      const first = built.findIndex((b) => b.problem);
      if (first >= 0) setOpen(first);
      return;
    }
    startSaving(async () => {
      const r = await saveLessonAction(id, draftLesson);
      if (r.errors) return setErrors(r.errors);
      if (start?.unit && r.id) {
        const fd = new FormData();
        fd.set("lessonId", r.id);
        await addLessonToUnit(start.unit.id, fd);
      }
      setDirty(false);
      router.push(start?.unit ? `/app/plan/units/${start.unit.id}` : `/app/library/lessons/${r.id}`);
    });
  };

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardTitle>1. What is the lesson about?</CardTitle>
          {start?.unit && <p className="mb-4 text-sm text-muted">This lesson will be added to the end of &quot;{start.unit.title}&quot;.</p>}
          {start?.unknownGoal && (
            <div className="mb-4">
              <Notice tone="warn">That curriculum goal wasn&apos;t found. You can search for one below, or leave it out.</Notice>
            </div>
          )}
          <div className="flex flex-col gap-4">
            <Field label="Lesson title" name="title" hint="e.g. Adding with apples" error={saveProblem && !details.title.trim() ? "Give the lesson a title." : undefined}>
              <input id="title" value={details.title} maxLength={120} onChange={(e) => change({ title: e.target.value })} className={inputStyles} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Subject" name="subject">
                <select id="subject" value={details.subject} onChange={(e) => change({ subject: e.target.value as Subject })} className={inputStyles}>
                  {SUBJECT_IDS.map((s) => (
                    <option key={s} value={s}>
                      {SUBJECT_NAMES[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Minutes" name="minutes" hint="10 to 20 is plenty for under-7s.">
                <input id="minutes" type="number" min={1} max={240} value={details.minutes} onChange={(e) => change({ minutes: e.target.value })} className={inputStyles} />
              </Field>
            </div>
            <Field label="Aim" name="aim" hint="What should they be able to do by the end? Pick one small thing, like: add two numbers up to 10.">
              <input id="aim" value={details.aim} maxLength={500} onChange={(e) => change({ aim: e.target.value })} className={inputStyles} />
            </Field>
            <details>
              <summary className="py-2.5 font-semibold">More (optional): things to get ready, notes, other subjects</summary>
              <div className="mt-4 flex flex-col gap-4">
                <Field label="You'll need" name="needs" hint="e.g. 10 apples, paper, a pencil">
                  <input id="needs" value={details.needs} maxLength={500} onChange={(e) => change({ needs: e.target.value })} className={inputStyles} />
                </Field>
                <Field label="Warm-up" name="warmUp" hint="A minute or two to get going, like counting to 20 while jumping.">
                  <input id="warmUp" value={details.warmUp} maxLength={500} onChange={(e) => change({ warmUp: e.target.value })} className={inputStyles} />
                </Field>
                <Field label="Notes for you" name="notes" hint="Only you see these while teaching. Leave a blank line between notes.">
                  <textarea id="notes" rows={4} value={details.notes} onChange={(e) => change({ notes: e.target.value })} className={inputStyles} />
                </Field>
                <fieldset>
                  <legend className="mb-1 font-semibold">Also counts as</legend>
                  <p className="mb-2 text-sm text-muted">Baking can be maths and science too. Tick any that fit.</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {SUBJECT_IDS.filter((s) => s !== details.subject && s !== "other").map((s) => (
                      <label key={s} className="flex min-h-11 items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-[var(--accent)]"
                          checked={details.also.includes(s)}
                          disabled={!details.also.includes(s) && details.also.length >= 6}
                          onChange={(e) => change({ also: e.target.checked ? [...details.also, s] : details.also.filter((x) => x !== s) })}
                        />
                        {SUBJECT_NAMES[s]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </div>
            </details>
            <ObjectivePicker all={objectives} subject={details.subject} chosen={details.objectives} onChange={(o) => change({ objectives: o })} />
          </div>
        </Card>

        <Card>
          <CardTitle>2. What will {childName} do?</CardTitle>
          <p className="mb-3 text-muted">A lesson is a few short activities, done in order.</p>
          <details className="mb-4 rounded-xl bg-surface-2 px-4" open={!lesson && drafts.length === 0}>
            <summary className="py-3 font-semibold">What makes a good lesson?</summary>
            <ol className="flex list-decimal flex-col gap-1.5 pb-4 pl-5">
              <li>
                <strong>Show.</strong> Do one yourself while they watch.
              </li>
              <li>
                <strong>Do it together.</strong> Try a few side by side.
              </li>
              <li>
                <strong>Let them do it alone.</strong> Keep it short and easy enough to get mostly right.
              </li>
              <li>
                <strong>Check.</strong> Ask two or three questions to see what stuck.
              </li>
            </ol>
          </details>
          {drafts.length === 0 && (
            <div className="mb-2 flex flex-col items-start gap-2">
              <Button type="button" onClick={addShape}>
                Start with these four steps
              </Button>
              <p className="text-sm text-muted">Adds an activity for each step, ready for you to fill in. Or pick your own below.</p>
            </div>
          )}
          <ol className="flex flex-col gap-3">
            {drafts.map((d, i) => (
              <li key={d.id} className={cx("rounded-xl border-2 p-3", i === open ? "border-ink" : "border-field")}>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setOpen(i)} aria-expanded={i === open} className="min-h-11 min-w-0 flex-1 basis-40 text-left">
                    <span className="tabular-nums text-muted">{i + 1}. </span>
                    <span className="font-bold">{d.title || "No title"}</span>
                    <span className="block text-sm text-muted">
                      {TYPE_NAME[d.type]}
                      {built[i].problem && i !== open && <span className="font-semibold text-warn"> · needs finishing</span>}
                    </span>
                  </button>
                  <span className="ml-auto flex gap-1.5">
                  <button type="button" className={smallButton} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${d.title} up`}>
                    ↑
                  </button>
                  <button type="button" className={smallButton} disabled={i === drafts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${d.title} down`}>
                    ↓
                  </button>
                  <button
                    type="button"
                    className={smallButton}
                    disabled={drafts.length >= 30}
                    onClick={() => {
                      changeDrafts([...drafts.slice(0, i + 1), { ...d, id: freshId() }, ...drafts.slice(i + 1)]);
                      setOpen(i + 1);
                    }}
                    aria-label={`Copy ${d.title}`}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className={cx(smallButton, "text-bad")}
                    onClick={() => {
                      changeDrafts(drafts.filter((_, k) => k !== i));
                      setOpen(Math.max(0, i <= open ? open - 1 : open));
                    }}
                    aria-label={`Remove ${d.title}`}
                  >
                    ✕
                  </button>
                  </span>
                </div>
                {i === open && <ActivityFields draft={d} onChange={(p) => edit(i, p)} problem={built[i].problem} />}
              </li>
            ))}
          </ol>
          {drafts.length < 30 && (
            <div className="mt-5">
              <h3 className="mb-2 font-semibold">{drafts.length ? "Add another activity" : "Pick an activity"}</h3>
              <div className="flex flex-col gap-4">
                {GROUPS.map((g) => (
                  <section key={g.name} aria-label={g.name}>
                    <h4 className="mb-1.5 text-sm font-semibold text-muted">{g.name}</h4>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {g.types.map((t) => (
                        <li key={t}>
                          <button type="button" onClick={() => add(t)} className="h-full min-h-11 w-full rounded-xl border-2 border-field px-3 py-2 text-left hover:border-accent hover:bg-surface-2">
                            <span className="block font-semibold">{TYPE_NAME[t]}</span>
                            <span className="block text-sm text-muted">{TYPE_BLURB[t]}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </Card>

        {errors.length > 0 && (
          <Notice tone="bad">
            <p className="mb-1">Nearly there. Fix these, then save again:</p>
            <ul role="alert" className="list-disc pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Notice>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save lesson"}
          </Button>
          <Link
            href={id ? `/app/library/lessons/${id}` : start?.unit ? `/app/plan/units/${start.unit.id}` : "/app/library/lessons"}
            onClick={(e) => dirty && !confirm("Leave without saving this lesson?") && e.preventDefault()}
            className={buttonStyles.ghost}
          >
            Cancel
          </Link>
        </div>
      </div>

      <section aria-label="Preview" className="min-w-0 xl:sticky xl:top-6">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">What {childName} sees</h2>
          <button type="button" className={smallButton} onClick={() => setRun(run + 1)}>
            Start again
          </button>
        </div>
        <div data-theme="paper_crayon" data-mode="light" className="max-h-[80vh] overflow-auto rounded-2xl bg-board-frame p-2">
          <div className="min-h-64 rounded-xl bg-paper p-5 text-ink sm:p-8">
            {shown ? (
              <>
                <h3 className="mb-5 font-display text-4xl" style={{ color: subjectColour(details.subject) }}>
                  {shown.title}
                </h3>
                <ActivityPreview key={`${run}:${JSON.stringify(shown)}`} lesson={draftLesson} activity={shown} childName={childName} />
              </>
            ) : (
              <p className="font-reading text-xl text-muted">{current ? "Fill in the activity and it shows up here." : "Add an activity and it shows up here, just as your child will see it."}</p>
            )}
          </div>
        </div>
        <p className="mt-2 text-sm text-muted">Tap things to try it out. Your answers here aren&apos;t kept.</p>
      </section>
    </div>
  );
}

function ActivityFields({ draft, onChange, problem }: { draft: Draft; onChange: (p: Partial<Draft>) => void; problem?: string }) {
  const name = (f: string) => `${draft.id}-${f}`;
  const box = (f: string, v: string) => onChange({ boxes: { ...draft.boxes, [f]: v } });
  return (
    <div className="mt-4 flex flex-col gap-4 border-t border-line pt-4">
      <Field label="Title" name={name("title")} hint="Your child sees this.">
        <input id={name("title")} value={draft.title} maxLength={120} onChange={(e) => onChange({ title: e.target.value })} className={inputStyles} />
      </Field>
      {FIELDS[draft.type].map((f) =>
        f.kind === "check" ? (
          <label key={f.name} className="flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={draft.boxes[f.name] === "yes"} onChange={(e) => box(f.name, e.target.checked ? "yes" : "")} />
            {f.label}
          </label>
        ) : (
          <Field key={f.name} label={f.label} name={name(f.name)} hint={f.hint}>
            {f.kind === "lines" ? (
              <textarea id={name(f.name)} rows={5} value={draft.boxes[f.name] ?? ""} placeholder={f.example} onChange={(e) => box(f.name, e.target.value)} className={inputStyles} />
            ) : (
              <input id={name(f.name)} type={f.kind === "number" ? "number" : "text"} min={1} value={draft.boxes[f.name] ?? ""} placeholder={f.example} onChange={(e) => box(f.name, e.target.value)} className={inputStyles} />
            )}
          </Field>
        ),
      )}
      <Field label="Instruction for the child (optional)" name={name("prompt")} hint="Shown above the activity, e.g. Say each one out loud.">
        <input id={name("prompt")} value={draft.prompt} maxLength={300} onChange={(e) => onChange({ prompt: e.target.value })} className={inputStyles} />
      </Field>
      <Field label="Note for you (optional)" name={name("teacher")} hint="Only you see this while teaching.">
        <input id={name("teacher")} value={draft.teacher} maxLength={1000} onChange={(e) => onChange({ teacher: e.target.value })} className={inputStyles} />
      </Field>
      {problem && <Notice tone="warn">{problem}</Notice>}
    </div>
  );
}

function ObjectivePicker({ all, subject, chosen, onChange }: { all: Objective[]; subject: string; chosen: string[]; onChange: (codes: string[]) => void }) {
  const [q, setQ] = useState("");
  const byCode = useMemo(() => new Map(all.map((o) => [o.code, o])), [all]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? all.filter((o) => !chosen.includes(o.code) && words.every((w) => `${o.code} ${o.text}`.toLowerCase().includes(w))) : [];
  const shown = found.sort((a, b) => Number(b.subject === subject) - Number(a.subject === subject)).slice(0, 8);
  return (
    <div className="flex flex-col gap-2">
      <Field label="Curriculum objectives" name="objective-search" hint="Optional. These are the goals schools work towards. Search by word, like: add, and tap one. The app then keeps track of what you've covered.">
        <input id="objective-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} className={inputStyles} />
      </Field>
      {words.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-xl bg-surface-2 p-2">
          {shown.length === 0 && <li className="px-2 py-1 text-sm text-muted">Nothing matches. Try one simpler word, like: count, spell or plants.</li>}
          {shown.map((o) => (
            <li key={o.code}>
              <button
                type="button"
                disabled={chosen.length >= 40}
                onClick={() => {
                  onChange([...chosen, o.code]);
                  setQ("");
                }}
                className="min-h-11 w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface"
              >
                {o.text} <span className="text-muted">({SUBJECT_NAMES[o.subject] ?? o.subject}, {o.stage})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen.length > 0 && (
        <ul className="flex flex-col gap-1">
          {chosen.map((c) => (
            <li key={c} className="flex items-center gap-2 rounded-lg bg-surface-2 pl-3 text-sm">
              <span className="min-w-0 flex-1">{byCode.get(c)?.text ?? c}</span>
              <button type="button" aria-label={`Remove objective ${c}`} onClick={() => onChange(chosen.filter((x) => x !== c))} className="inline-flex h-11 min-w-11 items-center justify-center text-bad">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
