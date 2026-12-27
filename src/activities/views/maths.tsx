"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { useActivity } from "../context";
import { itemsOf } from "../items";
import type { ActivityOf } from "../schema";
import { KidMark, Prompt, TeacherItems, TickIcon, kidButton } from "./common";

function NumberPad({ max, onPick, disabled }: { max: number; onPick: (n: number) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: max + 1 }, (_, n) => (
        <button key={n} type="button" disabled={disabled} onClick={() => onPick(n)} className={kidButton("min-h-14 min-w-16 text-3xl")}>
          {n}
        </button>
      ))}
    </div>
  );
}

export function PadChild() {
  const ctx = useActivity<ActivityOf<"pad">>();
  const items = itemsOf(ctx.activity);
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt}</Prompt>
      {ctx.activity.items.map((it, i) => {
        const key = items[i].key;
        const r = ctx.results.get(key);
        return (
          <div key={key} className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
            <div className="flex flex-wrap items-center gap-4">
              {it.show && it.count ? (
                <span className="text-5xl leading-snug tracking-[0.15em]" role="img" aria-label={`${it.count} to count`}>
                  {it.show.repeat(it.count)}
                </span>
              ) : (
                <span className="font-reading text-4xl">{it.prompt}</span>
              )}
              {r?.correctNow ? (
                <span className="inline-flex items-center gap-1 font-reading text-4xl font-bold text-good">
                  <TickIcon className="h-9 w-9" /> {it.answer}
                </span>
              ) : (
                <KidMark r={r} />
              )}
            </div>
            {!r?.correctNow && <NumberPad max={ctx.activity.max} onPick={(n) => ctx.log({ kind: "answer", item: key, value: n })} />}
          </div>
        );
      })}
    </div>
  );
}

export function NumberlineChild() {
  const ctx = useActivity<ActivityOf<"numberline">>();
  const [sel, setSel] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt}</Prompt>
      {ctx.activity.lines.map((ln, li) => {
        const step = ln.from < ln.to ? 1 : -1;
        const vals: number[] = [];
        for (let v = ln.from; v !== ln.to + step; v += step) vals.push(v);
        return (
          <div key={li} className="flex flex-col gap-3 rounded-2xl bg-surface-2 p-4">
            <p className="font-reading text-xl text-muted">{step > 0 ? "Counting up" : "Counting down"}</p>
            <div className="flex flex-wrap items-center gap-2 border-t-4 border-ink pt-3">
              {vals.map((v) => {
                if (!ln.blanks.includes(v))
                  return (
                    <span key={v} className="w-14 text-center font-reading text-3xl">
                      {v}
                    </span>
                  );
                const key = `${ln.from}→${ln.to}: ${v}`;
                const r = ctx.results.get(key);
                if (r?.correctNow)
                  return (
                    <span key={v} className="flex h-16 w-14 items-center justify-center rounded-xl border-[3px] border-good bg-good-soft font-reading text-3xl font-bold text-good">
                      {v}
                    </span>
                  );
                return (
                  <button
                    key={v}
                    type="button"
                    aria-label="Missing number"
                    onClick={() => setSel(key)}
                    className={cx("h-16 w-14 rounded-xl border-[3px] border-dashed border-ink font-reading text-3xl", sel === key ? "bg-highlight" : "bg-surface")}
                  >
                    ?
                  </button>
                );
              })}
            </div>
            {sel?.startsWith(`${ln.from}→${ln.to}:`) && (
              <NumberPad
                max={ctx.activity.max}
                onPick={async (n) => {
                  const rows = await ctx.log({ kind: "answer", item: sel, value: n });
                  if (rows[0]?.correct) setSel(null);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ChooseChild() {
  const ctx = useActivity<ActivityOf<"choose">>();
  const items = itemsOf(ctx.activity);
  return (
    <div className="flex flex-col gap-4">
      <Prompt>{ctx.activity.prompt}</Prompt>
      {ctx.activity.items.map((it, i) => {
        const key = items[i].key;
        const r = ctx.results.get(key);
        const tried = new Set((r?.attempts ?? []).map((a) => String(a.value)));
        return (
          <div key={key} className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface-2 p-4">
            {it.prompt && <span className="font-reading text-3xl">{it.prompt}</span>}
            {it.options.map((o) => {
              const right = r?.correctNow && String(o) === String(it.answer);
              const wrong = !right && tried.has(String(o));
              return (
                <button
                  key={String(o)}
                  type="button"
                  disabled={r?.correctNow}
                  onClick={() => ctx.log({ kind: "answer", item: key, value: o })}
                  className={kidButton(cx("min-h-20 min-w-24 text-5xl", right && "border-good bg-good-soft text-good", wrong && "border-warn bg-warn-soft"))}
                >
                  {String(o)}
                </button>
              );
            })}
            <KidMark r={r} />
          </div>
        );
      })}
    </div>
  );
}

export const ItemsTeacher = () => <TeacherItems />;
