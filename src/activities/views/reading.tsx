"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { useActivity } from "../context";
import { itemsOf } from "../items";
import type { ActivityOf } from "../schema";
import { Prompt, TeacherItems, kidButton } from "./common";

function useFlashOrder() {
  const ctx = useActivity<ActivityOf<"flash">>();
  const order = ctx.get<string[]>("order", ctx.activity.items);
  const i = Math.min(ctx.get<number>("i", 0), order.length - 1);
  const go = (n: number) => ctx.set("i", (n + order.length) % order.length);
  const mix = () => {
    const shuffled = [...ctx.activity.items].sort(() => Math.random() - 0.5);
    ctx.set("order", shuffled);
    ctx.set("i", 0);
  };
  return { order, i, go, mix };
}

export function FlashChild() {
  const ctx = useActivity<ActivityOf<"flash">>();
  const { order, i, go, mix } = useFlashOrder();
  return (
    <div className="flex flex-col items-center gap-6">
      <Prompt>{ctx.activity.prompt}</Prompt>
      <div className="flex h-60 w-full max-w-md items-center justify-center rounded-3xl border-4 border-ink bg-surface font-reading text-[9rem] font-bold leading-none">
        {order[i]}
      </div>
      <p className="font-reading text-xl text-muted">
        {i + 1} of {order.length}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" className={kidButton()} onClick={() => go(i - 1)}>
          Back
        </button>
        <button type="button" className={kidButton("bg-highlight")} onClick={() => go(i + 1)}>
          Next
        </button>
        <button type="button" className={kidButton()} onClick={mix}>
          Mix up
        </button>
      </div>
    </div>
  );
}

export function FlashTeacher() {
  const ctx = useActivity<ActivityOf<"flash">>();
  const { order, i, go } = useFlashOrder();
  const mark = (correct: boolean) => {
    void ctx.log({ kind: "mark", item: order[i], correct });
    go(i + 1);
  };
  return (
    <div className="flex flex-col gap-3">
      {ctx.canEdit && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 p-3">
          <span className="font-reading text-4xl font-bold">{order[i]}</span>
          <span className="text-sm text-muted">on screen now</span>
          <span className="ml-auto flex gap-2">
            <button type="button" onClick={() => mark(true)} className="h-12 rounded-xl bg-good-soft px-4 font-bold text-good">
              ✓ Next
            </button>
            <button type="button" onClick={() => mark(false)} className="h-12 rounded-xl bg-bad-soft px-4 font-bold text-bad">
              ✗ Next
            </button>
            <button type="button" onClick={() => go(i + 1)} className="h-12 rounded-xl border-2 border-line px-3 font-semibold">
              Skip
            </button>
          </span>
        </div>
      )}
      <TeacherItems />
    </div>
  );
}

export function WordsChild() {
  const ctx = useActivity<ActivityOf<"words">>();
  const [open, setOpen] = useState<Set<string>>(new Set());
  const items = itemsOf(ctx.activity);
  const tap = (key: string) => {
    if (!ctx.activity.fred) return;
    const next = new Set(open);
    if (next.has(key)) next.delete(key);
    else {
      next.add(key);
      if (!ctx.results.get(key)?.helped) void ctx.log({ kind: "help", item: key });
    }
    setOpen(next);
  };
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt}</Prompt>
      <div className="flex flex-wrap gap-4">
        {items.map((it) => {
          const r = ctx.results.get(it.key);
          return (
            <button
              type="button"
              key={it.key}
              onClick={() => tap(it.key)}
              className={cx(
                "flex min-w-32 flex-col items-center rounded-2xl border-[3px] bg-surface px-6 py-3 font-reading text-5xl",
                r?.correctNow ? "border-good" : "border-ink",
                !ctx.activity.fred && "cursor-default border-bad",
              )}
            >
              {it.label}
              {open.has(it.key) && it.parts && <span className="mt-1 text-2xl text-muted">{it.parts.join(" · ")}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SentencesChild() {
  const ctx = useActivity<ActivityOf<"sentences">>();
  return (
    <div className="flex flex-col gap-4">
      <Prompt>{ctx.activity.prompt}</Prompt>
      {ctx.activity.items.map((s) => (
        <p key={s} className={cx("rounded-2xl border-[3px] bg-surface px-6 py-4 font-reading text-4xl leading-snug", ctx.results.get(s)?.correctNow ? "border-good" : "border-ink")}>
          {s}
        </p>
      ))}
    </div>
  );
}

export const OralTeacher = () => <TeacherItems />;

function useStopwatch(onStop: (s: number) => void) {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const raf = useRef<number | null>(null);
  useEffect(() => {
    if (start == null) return;
    const tick = () => {
      setNow(Date.now());
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [start]);
  const elapsed = start == null ? 0 : (now - start) / 1000;
  const toggle = () => {
    if (start == null) {
      setStart(Date.now());
      setNow(Date.now());
    } else {
      onStop((Date.now() - start) / 1000);
      setStart(null);
    }
  };
  return { running: start != null, elapsed, toggle };
}

function useGoes() {
  const ctx = useActivity<ActivityOf<"timer">>();
  return ctx.events.filter((e) => e.kind === "time" && !ctx.events.some((v) => v.kind === "void" && (v.value as { voids?: number })?.voids === e.id)).map((e) => Number(e.value));
}

export function TimerChild() {
  const ctx = useActivity<ActivityOf<"timer">>();
  const goes = useGoes();
  const sw = useStopwatch((s) => void ctx.log({ kind: "time", value: s }));
  const best = goes.length ? Math.min(...goes) : null;
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt}</Prompt>
      <p className={cx("whitespace-pre-line rounded-2xl border-[3px] border-ink bg-surface px-6 py-4 font-reading leading-relaxed", ctx.activity.text.length > 160 ? "max-w-[65ch] text-2xl" : "text-4xl [word-spacing:0.5em]")}>{ctx.activity.text}</p>
      <div className="flex flex-wrap items-center gap-5">
        <button type="button" className={kidButton(sw.running ? "bg-bad-soft" : "bg-highlight")} onClick={sw.toggle}>
          {sw.running ? "Stop" : "Go"}
        </button>
        <span className="font-reading text-5xl font-bold tabular-nums">{sw.elapsed.toFixed(1)}</span>
      </div>
      {goes.length > 0 && (
        <ol className="flex flex-wrap gap-3 font-reading text-2xl">
          {goes.map((g, i) => (
            <li key={i} className={cx("rounded-xl px-3 py-1", g === best ? "bg-good-soft font-bold text-good" : "bg-surface-2")}>
              Go {i + 1}: {g.toFixed(1)}s
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function TimerTeacher() {
  const ctx = useActivity<ActivityOf<"timer">>();
  const goes = useGoes();
  const sw = useStopwatch((s) => void ctx.log({ kind: "time", value: s }));
  const best = goes.length ? Math.min(...goes) : null;
  return (
    <div className="flex flex-col gap-3">
      <p className="whitespace-pre-line font-reading text-lg">{ctx.activity.text}</p>
      <div className="flex flex-wrap items-center gap-3">
        {goes.length === 0 && <span className="text-muted">No goes yet.</span>}
        {goes.map((g, i) => (
          <span key={i} className={cx("rounded-lg px-2.5 py-1 text-sm font-semibold", g === best ? "bg-good-soft text-good" : "bg-surface-2")}>
            {g.toFixed(1)}s{g === best && goes.length > 1 ? " best" : ""}
          </span>
        ))}
        {ctx.canEdit && (
          <button type="button" onClick={sw.toggle} className="ml-auto h-11 rounded-xl border-2 border-line px-3 font-semibold">
            {sw.running ? `Stop ${sw.elapsed.toFixed(1)}` : "Time it from here"}
          </button>
        )}
      </div>
    </div>
  );
}
