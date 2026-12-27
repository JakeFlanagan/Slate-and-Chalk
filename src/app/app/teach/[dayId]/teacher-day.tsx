"use client";

import { useMemo, useRef, useState } from "react";
import type { DayView, Snapshot } from "@/lib/days";
import { useLiveDay } from "@/activities/live-client";
import { ActivityProvider, SUBJECT_COLOUR, SUBJECT_NAME } from "@/activities/provider";
import { VIEWS } from "@/activities/registry";
import { ActivityPhotos } from "@/activities/views/common";
import { markStatus, markedDone, type Mark } from "@/activities/scoring";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import type { EventPost } from "@/activities/live-client";
import type { LiveEventRow } from "@/lib/days";
import { firstGoSummary, liveEvents, scoreActivity } from "@/activities/scoring";
import { Badge, Card, cx, linkStyles } from "@/components/ui";
import { niceDate } from "@/lib/dates";

const MOOD = { green: { label: "Ready", tone: "good" }, amber: { label: "Wobbly", tone: "warn" }, red: { label: "Not great", tone: "bad" } } as const;

export function TeacherDay({ day, snapshot, canEdit }: { day: DayView; snapshot: Snapshot; canEdit: boolean }) {
  const live = useLiveDay(day.id, snapshot, day.lessons.map((l) => ({ scheduledId: l.scheduledId, status: l.status })), "teacher");
  const childLessonId = live.state["child.lesson"] as string | undefined;
  const [tab, setTab] = useState(() => Math.max(0, day.lessons.findIndex((l) => l.lessonId === childLessonId)));
  const lesson = day.lessons[tab];
  const childOn = day.lessons.find((l) => l.lessonId === childLessonId) ?? day.lessons[0];
  const childPos = (lessonId: string) => Number(live.state[`child.pos.${lessonId}`] ?? 0);
  const events = useMemo(() => liveEvents(live.events), [live.events]);
  const dayMood = events.find((e) => e.kind === "mood" && !e.lessonId)?.value as keyof typeof MOOD | undefined;

  const [follow, setFollow] = useState(true);
  const [seenChildLesson, setSeenChildLesson] = useState(childLessonId);
  if (childLessonId !== seenChildLesson) {
    setSeenChildLesson(childLessonId);
    const i = day.lessons.findIndex((l) => l.lessonId === childLessonId);
    if (i >= 0 && follow) setTab(i);
  }

  const send = (lessonId: string, activity = 0) => {
    live.setState(`child.pos.${lessonId}`, activity);
    live.setState("child.lesson", lessonId);
    live.setState("goto", { lessonId, activity, n: Date.now() });
  };
  const lessonStatus = (scheduledId: string) => live.lessons.find((l) => l.scheduledId === scheduledId)?.status;

  const summary = (lessonId: string) => {
    const l = day.lessons.find((x) => x.lessonId === lessonId)!;
    const all = l.activities.flatMap((a) => [...scoreActivity(live.events, lessonId, a.id).values()]);
    const s = firstGoSummary(all);
    const ev = events.filter((e) => e.lessonId === lessonId);
    const mins = ev.length > 1 ? Math.round((Date.parse(ev[ev.length - 1].createdAt) - Date.parse(ev[0].createdAt)) / 60000) : 0;
    const helps = ev.filter((e) => e.help).length;
    const mood = [...ev].reverse().find((e) => e.kind === "mood")?.value as keyof typeof MOOD | undefined;
    return { ...s, mins, helps, mood };
  };

  const notesKey = `teacher.notes.${lesson.lessonId}`;
  const photoInput = useRef<HTMLInputElement>(null);
  const lessonPhotos = live.evidence.filter((e) => e.scheduledLessonId === lesson.scheduledId && !e.activityId);
  const s = summary(lesson.lessonId);
  const colour = SUBJECT_COLOUR[lesson.subject] ?? SUBJECT_COLOUR.other;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{niceDate(day.date)}</p>
          <h1 className="text-3xl font-bold">{day.child.name}&apos;s day</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold", live.connection === "live" ? "bg-good-soft text-good" : "bg-warn-soft text-warn")}>
            <span className={cx("h-2 w-2 rounded-full", live.connection === "live" ? "bg-good" : "bg-warn")} />
            {live.connection === "live" ? "Live" : "Reconnecting"}
          </span>
          {dayMood ? <Badge tone={MOOD[dayMood].tone}>Check-in: {MOOD[dayMood].label}</Badge> : <Badge>Not checked in yet</Badge>}
          <Badge>
            On {day.child.name}&apos;s screen: {SUBJECT_NAME[childOn.subject]} · {childOn.activities[Math.min(childPos(childOn.lessonId), childOn.activities.length - 1)]?.title}
          </Badge>
        </div>
      </header>

      {live.error && <p className="rounded-xl bg-warn-soft px-4 py-2 font-semibold text-warn">{live.error}</p>}

      <nav className="flex gap-2 overflow-x-auto" aria-label="Lessons">
        {day.lessons.map((l, i) => {
          const c = SUBJECT_COLOUR[l.subject] ?? SUBJECT_COLOUR.other;
          const done = lessonStatus(l.scheduledId) === "done";
          return (
            <button
              key={l.scheduledId}
              type="button"
              onClick={() => {
                setFollow(l.lessonId === childOn.lessonId);
                setTab(i);
              }}
              aria-current={i === tab ? "true" : undefined}
              className={cx("flex min-h-11 shrink-0 items-center gap-2 rounded-xl border-2 px-3.5 py-2 font-semibold", i === tab ? "text-[#1d1d1b]" : "border-field")}
              style={i === tab ? { background: c, borderColor: c } : undefined}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
              {SUBJECT_NAME[l.subject] ?? l.title}
              {l.startsAt && <span className="text-sm font-normal opacity-80">{l.startsAt}</span>}
              {done && <span aria-label="finished">✓</span>}
              {childOn.lessonId === l.lessonId && <span className="rounded-full bg-surface px-1.5 text-xs text-ink">{day.child.name}</span>}
            </button>
          );
        })}
      </nav>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className="flex flex-col gap-3" style={{ borderTop: `6px solid ${colour}` }}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">{lesson.title}</h2>
                <p className="text-sm text-muted">
                  {[lesson.startsAt, lesson.minutes ? `${lesson.minutes} min` : null].filter(Boolean).join(" · ")}
                </p>
              </div>
              {canEdit && childOn.lessonId !== lesson.lessonId && (
                <button type="button" onClick={() => send(lesson.lessonId, 0)} className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink">
                  Put this on {day.child.name}&apos;s screen
                </button>
              )}
            </div>
            {lesson.aim && (
              <p>
                <strong>Aim:</strong> {lesson.aim}
              </p>
            )}
            {lesson.needs && (
              <p>
                <strong>You&apos;ll need:</strong> {lesson.needs}
              </p>
            )}
            {lesson.warmUp && (
              <p>
                <strong>Warm-up:</strong> {lesson.warmUp}
              </p>
            )}
            {lesson.teacherNotes.length > 0 && (
              <details className="rounded-xl bg-surface-2 px-3 py-1">
                <summary className="py-2.5 font-semibold">How to run it</summary>
                <div className="mt-2 flex flex-col gap-2">
                  {lesson.teacherNotes.map((n) => (
                    <p key={n}>{n}</p>
                  ))}
                </div>
              </details>
            )}
            <div className="flex flex-wrap gap-2 text-sm">
              {s.total > 0 && <Badge tone={s.right === s.total ? "good" : "neutral"}>First go: {s.right} of {s.total}</Badge>}
              {s.mins > 0 && <Badge>{s.mins} min so far</Badge>}
              {s.helps > 0 && <Badge tone="warn">Asked for help: {s.helps}</Badge>}
              {s.mood && <Badge tone={MOOD[s.mood].tone}>Felt: {MOOD[s.mood].label}</Badge>}
            </div>
          </Card>

          {lesson.activities.map((a, i) => {
            const View = VIEWS[a.type].teacher;
            const here = childOn.lessonId === lesson.lessonId && childPos(lesson.lessonId) === i;
            return (
              <Card key={a.id} className={cx("flex flex-col gap-3", here && "outline outline-4 outline-highlight")}>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-bold">{a.title}</h3>
                  {here && <Badge tone="warn">{day.child.name} is here</Badge>}
                  {canEdit && !here && (
                    <button type="button" onClick={() => send(lesson.lessonId, i)} className={cx(linkStyles, "ml-auto text-sm")}>
                      Move {day.child.name} here
                    </button>
                  )}
                </div>
                {a.teacher && <p className="text-sm text-muted">{a.teacher}</p>}
                <ActivityProvider live={live} lesson={lesson} activity={a} role="teacher" canEdit={canEdit} childName={day.child.name}>
                  <View />
                  <div className="flex flex-wrap items-end justify-between gap-3 border-t border-dashed border-line pt-3">
                    {a.type !== "draw" ? <ActivityPhotos /> : <span />}
                    <MarkMenu lessonId={lesson.lessonId} activityId={a.id} events={events} canEdit={canEdit} post={live.post} />
                  </div>
                </ActivityProvider>
              </Card>
            );
          })}

          <Card className="flex flex-col gap-3">
            <LessonNotes key={notesKey} initial={(live.state[notesKey] as string) ?? ""} disabled={!canEdit} onChange={(v) => live.setState(notesKey, v, 700)} />
            <div className="flex flex-wrap items-center gap-3">
              {lessonPhotos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.id} src={p.url} alt="Lesson photo" className="h-24 w-24 rounded-xl object-cover" />
              ))}
              {canEdit && (
                <>
                  <input
                    ref={photoInput}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await live.upload(f, { lessonId: lesson.lessonId, kind: "photo", caption: lesson.title });
                      e.target.value = "";
                    }}
                  />
                  <button type="button" onClick={() => photoInput.current?.click()} className="min-h-11 rounded-xl border-2 border-accent px-4 font-semibold">
                    Add a photo
                  </button>
                  {lessonStatus(lesson.scheduledId) !== "done" && (
                    <button type="button" onClick={() => live.post({ kind: "done", lessonId: lesson.lessonId })} className="min-h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink">
                      Mark lesson finished
                    </button>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <h2 className="mb-2 text-lg font-bold">The day</h2>
            <ol className="flex flex-col gap-1.5 text-sm">
              {day.schedule.map((s) => (
                <li key={`${s.at}${s.label}`} className="flex gap-2">
                  <span className="w-11 shrink-0 tabular-nums text-muted">{s.at}</span>
                  <span>{s.label}</span>
                </li>
              ))}
            </ol>
            {day.notes && <p className="mt-3 whitespace-pre-line text-sm text-muted">{day.notes}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}

function LessonNotes({ initial, disabled, onChange }: { initial: string; disabled: boolean; onChange: (v: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="lesson-notes" className="text-lg font-bold">
        Notes on this lesson
      </label>
      <textarea
        id="lesson-notes"
        rows={3}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          setValue(e.target.value);
          onChange(e.target.value);
        }}
        placeholder="Anything worth remembering: what clicked, what didn't, what to try next time"
        className="rounded-xl border-2 border-field bg-surface p-3"
      />
    </>
  );
}

const MARKS = {
  done: { label: "Done", style: "bg-good-soft text-good border-good" },
  partly: { label: "Partly done", style: "bg-warn-soft text-warn border-warn" },
  skipped: { label: "Skipped", style: "bg-surface-2 text-muted border-line" },
} as const;

function MarkMenu(props: { lessonId: string; activityId: string; events: LiveEventRow[]; canEdit: boolean; post: (e: EventPost) => Promise<unknown> }) {
  const mark = markedDone(props.events, props.lessonId, props.activityId);
  const status = markStatus(mark);
  const set = (s: Mark) => props.post({ kind: "done", lessonId: props.lessonId, activityId: props.activityId, value: { status: s } });
  const clear = () => mark && props.post({ kind: "void", lessonId: props.lessonId, activityId: props.activityId, value: { voids: mark.id } });
  if (!props.canEdit) return status ? <Badge tone={status === "done" ? "good" : status === "partly" ? "warn" : "neutral"}>{MARKS[status].label}</Badge> : null;
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={cx("inline-flex min-h-11 items-center gap-2 rounded-xl border-2 px-4 font-semibold", status ? MARKS[status].style : "border-accent text-ink")}
      >
        {status ? `${status === "done" ? "✓ " : ""}${MARKS[status].label}` : "Mark"}
        <span aria-hidden="true">▾</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-50 min-w-44 rounded-xl border-2 border-line bg-surface p-1.5 text-ink shadow-lg">
          {(Object.keys(MARKS) as Mark[]).map((m) => (
            <DropdownMenu.Item
              key={m}
              onSelect={() => set(m)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 font-semibold outline-none data-[highlighted]:bg-surface-2"
            >
              <span className={cx("h-3 w-3 rounded-full border-2", MARKS[m].style)} aria-hidden="true" />
              {MARKS[m].label}
              {status === m && <span className="ml-auto" aria-label="current">✓</span>}
            </DropdownMenu.Item>
          ))}
          {mark && (
            <>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              <DropdownMenu.Item onSelect={() => clear()} className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm outline-none data-[highlighted]:bg-surface-2">
                Clear mark
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
