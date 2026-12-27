"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DayView, Snapshot } from "@/lib/days";
import { useLiveDay } from "@/activities/live-client";
import { ActivityProvider, SUBJECT_COLOUR, SUBJECT_NAME } from "@/activities/provider";
import { VIEWS } from "@/activities/registry";
import { itemsOf } from "@/activities/items";
import { liveEvents, markStatus, markedDone, scoreActivity } from "@/activities/scoring";
import { StarIcon, TickIcon, kidButton } from "@/activities/views/common";
import { cx } from "@/components/ui";
import { FinishedScreen } from "./star-shower";

type Goto = { lessonId: string; activity?: number; n: number };

const MOODS = [
  { id: "green", label: "Ready to go", colour: "#3f9a5f" },
  { id: "amber", label: "A bit wobbly", colour: "#e0a030" },
  { id: "red", label: "Not great", colour: "#d4574e" },
] as const;

function Hills() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-40 w-full" viewBox="0 0 1280 160" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 70 C220 10 420 100 640 55 C860 10 1060 90 1280 40 L1280 160 L0 160 Z" fill="#b9d8b0" />
      <path d="M0 120 C260 70 520 150 780 110 C980 80 1140 125 1280 100 L1280 160 L0 160 Z" fill="#8fc093" />
    </svg>
  );
}

export function ChildDay({ day, snapshot }: { day: DayView; snapshot: Snapshot }) {
  const live = useLiveDay(day.id, snapshot, day.lessons.map((l) => ({ scheduledId: l.scheduledId, status: l.status })), "child");
  const [lessonIdx, setLessonIdx] = useState(() => {
    const id = snapshot.state["child.lesson"];
    return Math.max(0, day.lessons.findIndex((l) => l.lessonId === id));
  });
  const lesson = day.lessons[lessonIdx];
  const posKey = (l: string) => `child.pos.${l}`;
  const pos = Math.min(Number(live.state[posKey(lesson.lessonId)] ?? 0), lesson.activities.length - 1);
  const [finishing, setFinishing] = useState(false);
  const opened = useRef(new Set<string>());

  const showLesson = (i: number) => {
    setLessonIdx(i);
    setFinishing(false);
    live.setState("child.lesson", day.lessons[i].lessonId);
  };
  const showActivity = (n: number) => {
    live.setState(posKey(lesson.lessonId), n);
    setFinishing(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goto = live.state.goto as Goto | undefined;
  const [seenGoto, setSeenGoto] = useState(goto?.n ?? 0);
  if (goto && goto.n !== seenGoto) {
    setSeenGoto(goto.n);
    const i = day.lessons.findIndex((l) => l.lessonId === goto.lessonId);
    if (i >= 0) {
      setLessonIdx(i);
      setFinishing(false);
    }
  }

  useEffect(() => {
    const id = lesson.lessonId;
    if (opened.current.has(id) || live.events.some((e) => e.kind === "open" && e.lessonId === id)) return;
    opened.current.add(id);
    void live.post({ kind: "open", lessonId: id });
  }, [lesson.lessonId, live]);

  const stars = useMemo(() => {
    let n = 0;
    for (const l of day.lessons)
      for (const a of l.activities) for (const r of scoreActivity(live.events, l.lessonId, a.id).values()) if (r.firstGo) n++;
    return n;
  }, [live.events, day.lessons]);

  const dayMood = liveEvents(live.events).find((e) => e.kind === "mood" && !e.lessonId);
  const lessonDone = (scheduledId: string) => live.lessons.find((l) => l.scheduledId === scheduledId)?.status === "done";
  const activityDone = (lessonId: string, activityIdx: number) => {
    const l = day.lessons.find((x) => x.lessonId === lessonId)!;
    const a = l.activities[activityIdx];
    const mark = markStatus(markedDone(live.events, lessonId, a.id));
    if (mark === "done") return true;
    if (mark) return false;
    const photos = live.evidence.filter((e) => e.kind === "photo" && e.scheduledLessonId === l.scheduledId && e.activityId === a.id);
    if (a.type === "draw") return a.canvases.every((c) => photos.some((p) => p.caption === c));
    if (a.type === "paper") return photos.length > 0 || live.events.some((e) => e.kind === "written" && e.lessonId === lessonId && e.activityId === a.id);
    const items = itemsOf(a);
    if (items.length === 0 || items.some((i) => i.oral)) return false;
    const r = scoreActivity(live.events, lessonId, a.id);
    return items.every((i) => r.get(i.key)?.correctNow);
  };

  const markOf = (lessonId: string, activityId: string) => markStatus(markedDone(live.events, lessonId, activityId));

  const allDone = day.lessons.every((l) => lessonDone(l.scheduledId));
  const [celebrating, setCelebrating] = useState(allDone);
  const [wasAllDone, setWasAllDone] = useState(allDone);
  if (allDone !== wasAllDone) {
    setWasAllDone(allDone);
    if (allDone) setCelebrating(true);
  }

  const activity = lesson.activities[pos];
  const View = VIEWS[activity.type].child;
  const colour = SUBJECT_COLOUR[lesson.subject] ?? SUBJECT_COLOUR.other;
  const theme = day.child.theme;
  const dateText = new Date(`${day.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  if (celebrating && dayMood)
    return (
      <FinishedScreen
        theme={theme}
        name={day.child.name}
        stars={stars}
        lessons={day.lessons.map((l) => ({ id: l.scheduledId, name: SUBJECT_NAME[l.subject] ?? l.title, colour: SUBJECT_COLOUR[l.subject] ?? SUBJECT_COLOUR.other }))}
        onBack={() => setCelebrating(false)}
      />
    );

  return (
    <div data-theme={theme} data-mode="light" className="min-h-screen bg-board-frame p-2 sm:p-4">
      <div className="relative min-h-[calc(100vh-1rem)] overflow-hidden rounded-xl bg-board text-board-ink sm:min-h-[calc(100vh-2rem)]">
        {theme === "garden_path" && <Hills />}
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 py-5 sm:px-8">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-5xl leading-none">Hi {day.child.name}!</h1>
              <p className="mt-1 font-reading text-xl opacity-80">{dateText}</p>
            </div>
            <div className="flex items-center gap-2 font-display text-3xl" aria-label={`${stars} stars today`}>
              <StarIcon className="h-10 w-10" />
              {stars}
            </div>
          </header>

          <nav className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3" aria-label="Lessons">
            {day.lessons.map((l, i) => {
              const c = SUBJECT_COLOUR[l.subject] ?? SUBJECT_COLOUR.other;
              const active = i === lessonIdx;
              return (
                <button
                  key={l.scheduledId}
                  type="button"
                  onClick={() => showLesson(i)}
                  aria-current={active ? "true" : undefined}
                  className={cx("flex items-center justify-center gap-2 min-h-16 rounded-2xl border-[3px] px-2 py-2 font-display text-2xl sm:text-3xl", active ? "text-ink" : "border-dashed bg-transparent")}
                  style={active ? { background: c, borderColor: c } : { borderColor: c, color: theme === "chalkboard" ? c : undefined }}
                >
                  {lessonDone(l.scheduledId) && <TickIcon className="h-6 w-6" />}
                  {SUBJECT_NAME[l.subject] ?? l.title}
                </button>
              );
            })}
          </nav>

          <div className="flex flex-col gap-5 lg:flex-row">
            <ol className="flex gap-2 overflow-x-auto lg:w-56 lg:shrink-0 lg:flex-col" aria-label="Activities">
              {lesson.activities.map((a, i) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => showActivity(i)}
                    className={cx("flex min-h-12 w-full items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 lg:whitespace-normal text-left font-reading text-lg", i === pos ? "bg-paper font-bold text-ink" : "opacity-85")}
                  >
                    {activityDone(lesson.lessonId, i) ? (
                      <TickIcon className="h-5 w-5 shrink-0 text-good" />
                    ) : markOf(lesson.lessonId, a.id) === "skipped" ? (
                      <span className="h-1 w-4 shrink-0 rounded-full bg-current opacity-60" aria-label="skipped" />
                    ) : markOf(lesson.lessonId, a.id) === "partly" ? (
                      <span className="h-4 w-4 shrink-0 rounded-full border-[3px] border-warn bg-[linear-gradient(90deg,var(--warn)_50%,transparent_50%)]" aria-label="partly done" />
                    ) : (
                      <span className="h-4 w-4 shrink-0 rounded-full border-[3px]" style={{ borderColor: colour, background: i === pos ? colour : "transparent" }} />
                    )}
                    {a.title}
                  </button>
                </li>
              ))}
            </ol>

            <section className="relative min-w-0 flex-1 rounded-3xl bg-paper p-5 text-ink shadow-sm sm:p-8">
              {finishing ? (
                <div className="flex flex-col items-center gap-6 py-6 text-center">
                  <h2 className="font-display text-5xl" style={{ color: colour }}>
                    {SUBJECT_NAME[lesson.subject]} finished!
                  </h2>
                  <p className="font-reading text-3xl">How did that feel?</p>
                  <div className="flex flex-wrap justify-center gap-4">
                    {MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={kidButton("min-h-24 min-w-40 flex-col gap-1 text-2xl")}
                        onClick={async () => {
                          await live.post({ kind: "mood", lessonId: lesson.lessonId, value: m.id });
                          await live.post({ kind: "done", lessonId: lesson.lessonId });
                          setFinishing(false);
                          if (lessonIdx < day.lessons.length - 1) showLesson(lessonIdx + 1);
                        }}
                      >
                        <span className="h-8 w-8 rounded-full" style={{ background: m.colour }} />
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {live.error && (
                    <p role="alert" className="rounded-xl bg-warn-soft px-4 py-2 font-reading text-lg text-warn">
                      {live.error}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="mb-5 flex flex-wrap items-center gap-4">
                    <h2 className="font-display text-4xl sm:text-5xl" style={{ color: theme === "chalkboard" ? undefined : colour }}>
                      {activity.title}
                    </h2>
                    {activityDone(lesson.lessonId, pos) ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-good-soft px-4 py-1.5 font-reading text-2xl font-bold text-good">
                        <TickIcon className="h-7 w-7" /> Done!
                      </span>
                    ) : markOf(lesson.lessonId, activity.id) === "partly" ? (
                      <span className="rounded-full bg-warn-soft px-4 py-1.5 font-reading text-2xl font-bold text-warn">Partly done</span>
                    ) : markOf(lesson.lessonId, activity.id) === "skipped" ? (
                      <span className="rounded-full bg-surface-2 px-4 py-1.5 font-reading text-2xl text-muted">Skipped today</span>
                    ) : null}
                  </div>
                  <ActivityProvider key={`${lesson.lessonId}.${activity.id}`} live={live} lesson={lesson} activity={activity} role="child" canEdit childName={day.child.name}>
                    <View />
                  </ActivityProvider>
                  <div className="mt-8 flex flex-wrap justify-between gap-3">
                    {pos > 0 && (
                      <button type="button" className={kidButton("!px-4 !text-2xl sm:!px-5 sm:!text-3xl")} onClick={() => showActivity(pos - 1)}>
                        Go back
                      </button>
                    )}
                    {pos < lesson.activities.length - 1 ? (
                      <button type="button" className={kidButton("ml-auto !bg-highlight !px-4 !text-2xl sm:!px-5 sm:!text-3xl")} onClick={() => showActivity(pos + 1)}>
                        Next one
                      </button>
                    ) : (
                      !lessonDone(lesson.scheduledId) && (
                        <button type="button" className={kidButton("ml-auto !bg-highlight !px-4 !text-2xl sm:!px-5 sm:!text-3xl")} onClick={() => setFinishing(true)}>
                          I&apos;ve finished!
                        </button>
                      )
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
          {live.error && <p className="rounded-xl bg-warn-soft px-4 py-2 font-reading text-lg text-warn">{live.error}</p>}
        </div>

        {!dayMood && (
          <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="checkin">
            <div className="flex max-w-3xl flex-col items-center gap-6 max-h-full overflow-y-auto rounded-3xl bg-paper p-5 text-center sm:p-8 text-ink">
              <h2 id="checkin" className="font-display text-5xl">
                Hello, {day.child.name}!
              </h2>
              <p className="font-reading text-3xl">How are you feeling?</p>
              <div className="flex flex-wrap justify-center gap-4">
                {MOODS.map((m) => (
                  <button key={m.id} type="button" className={kidButton("min-h-28 min-w-40 flex-col gap-2 text-2xl")} onClick={() => live.post({ kind: "mood", value: m.id })}>
                    <span className="h-10 w-10 rounded-full" style={{ background: m.colour }} />
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="font-reading text-xl text-muted">
                Today: {day.lessons.map((l) => SUBJECT_NAME[l.subject] ?? l.title).join(", ")}
              </p>
              {live.error && (
                <p role="alert" className="rounded-xl bg-warn-soft px-4 py-2 font-reading text-lg text-warn">
                  {live.error}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
