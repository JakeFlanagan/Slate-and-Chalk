"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";
import { useActivity } from "../context";
import type { ActivityOf } from "../schema";
import { ActivityPhotos, KidMark, Prompt, StarIcon, TeacherItems, TickIcon, kidButton } from "./common";

export function SortChild() {
  const ctx = useActivity<ActivityOf<"sort">>();
  const placed = ctx.get<Record<string, string>>("placed", {});
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const pool = ctx.activity.items.filter((it) => !placed[it.text]);
  const put = (bin: string) => {
    if (!picked) return;
    ctx.set("placed", { ...placed, [picked]: bin });
    setPicked(null);
    setChecked(false);
  };
  const check = async () => {
    for (const it of ctx.activity.items) {
      const bin = placed[it.text];
      const r = ctx.results.get(it.text);
      if (bin && !r?.correctNow) await ctx.log({ kind: "answer", item: it.text, value: bin });
    }
    setChecked(true);
  };
  const allRight = ctx.activity.items.every((it) => ctx.results.get(it.text)?.correctNow);
  const tile = (text: string, inBin: boolean) => {
    const r = ctx.results.get(text);
    const bad = checked && inBin && r && !r.correctNow;
    return (
      <button
        key={text}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (r?.correctNow) return;
          setPicked(picked === text ? null : text);
        }}
        className={cx(
          "rounded-2xl border-[3px] px-4 py-2 font-reading text-2xl",
          picked === text ? "border-ink bg-highlight" : r?.correctNow ? "border-good bg-good-soft" : bad ? "border-warn bg-warn-soft" : "border-ink bg-surface",
        )}
      >
        {text}
      </button>
    );
  };
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt ?? "Tap a card, then tap the box it goes in."}</Prompt>
      <div className="flex min-h-16 flex-wrap gap-3">{pool.map((it) => tile(it.text, false))}</div>
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${ctx.activity.bins.length}, minmax(0, 1fr))` }}>
        {ctx.activity.bins.map((b) => (
          <div
            key={b.key}
            role="button"
            tabIndex={0}
            aria-label={`Put it in ${b.label}`}
            onClick={() => put(b.key)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && put(b.key)}
            className={cx("flex min-h-52 flex-col gap-3 rounded-3xl border-4 bg-surface p-4", picked ? "border-highlight" : "border-ink")}
          >
            <p className="text-center font-reading text-3xl font-bold">{b.label}</p>
            <div className="flex flex-wrap gap-2">{ctx.activity.items.filter((it) => placed[it.text] === b.key).map((it) => tile(it.text, true))}</div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-4">
        {allRight ? (
          <span className="flex items-center gap-2 font-reading text-3xl font-bold text-good">
            <StarIcon className="h-10 w-10" /> All right!
          </span>
        ) : (
          <button type="button" className={kidButton("bg-highlight")} onClick={check} disabled={Object.keys(placed).length === 0}>
            Check
          </button>
        )}
        {checked && !allRight && <span className="font-reading text-2xl text-warn">Move the orange ones.</span>}
      </div>
    </div>
  );
}

export function SortTeacher() {
  const ctx = useActivity<ActivityOf<"sort">>();
  const placed = ctx.get<Record<string, string>>("placed", {});
  return (
    <TeacherItems
      extra={(it) => {
        const where = placed[it.key];
        const label = ctx.activity.bins.find((b) => b.key === where)?.label;
        return where && !ctx.results.get(it.key)?.correctNow ? <span className="ml-2 text-sm text-muted">(in {label})</span> : null;
      }}
    />
  );
}

export function TalkView() {
  const ctx = useActivity<ActivityOf<"talk">>();
  const child = ctx.role === "child";
  return (
    <div className="flex flex-col gap-4">
      {child && <Prompt>{ctx.activity.prompt}</Prompt>}
      {ctx.activity.fields.map((f, i) => (
        <SyncedText key={f} label={f} stateKey={`f${i}`} multiline={i === ctx.activity.fields.length - 1 && ctx.activity.fields.length > 1} big={child} />
      ))}
    </div>
  );
}

function SyncedText({ label, stateKey, multiline, big }: { label: string; stateKey: string; multiline?: boolean; big?: boolean }) {
  const ctx = useActivity();
  const remote = ctx.get<string>(stateKey, "");
  const [value, setValue] = useState(remote);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setValue(remote);
  }, [remote]);
  const id = `${ctx.key(stateKey)}-${ctx.role}`;
  const cls = cx("w-full rounded-2xl border-[3px] border-line bg-surface px-4 py-3", big ? "font-reading text-3xl" : "text-base");
  const props = {
    id,
    value,
    disabled: !ctx.canEdit,
    onFocus: () => (focused.current = true),
    onBlur: () => (focused.current = false),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValue(e.target.value);
      ctx.set(stateKey, e.target.value, 500);
    },
    className: cls,
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={big ? "font-reading text-2xl" : "font-semibold"}>
        {label}
      </label>
      {multiline ? <textarea rows={3} {...props} /> : <input {...props} />}
    </div>
  );
}

export function PickView() {
  const ctx = useActivity<ActivityOf<"pick">>();
  const picks = ctx.get<string[]>("picks", []);
  const child = ctx.role === "child";
  const toggle = (label: string) => {
    if (!ctx.canEdit) return;
    if (picks.includes(label)) ctx.set("picks", picks.filter((p) => p !== label));
    else if (picks.length < ctx.activity.count) ctx.set("picks", [...picks, label]);
  };
  return (
    <div className="flex flex-col gap-5">
      {child && <Prompt>{ctx.activity.prompt ?? `Pick ${ctx.activity.count}.`}</Prompt>}
      <div className={cx("grid gap-3", child ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3")}>
        {ctx.activity.options.map((o) => (
          <button
            key={o.label}
            type="button"
            onClick={() => toggle(o.label)}
            aria-pressed={picks.includes(o.label)}
            className={cx(
              "flex flex-col items-center gap-1 rounded-2xl border-[3px] p-3",
              child ? "font-reading text-2xl" : "text-sm font-semibold",
              picks.includes(o.label) ? "border-ink bg-highlight" : "border-line bg-surface",
            )}
          >
            {o.icon && <span className={child ? "text-5xl" : "text-2xl"}>{o.icon}</span>}
            {o.label}
          </button>
        ))}
      </div>
      {picks.map((p) => (
        <SyncedText key={p} label={`${p}. ${ctx.activity.detail}`} stateKey={`d${ctx.activity.options.findIndex((o) => o.label === p)}`} big={child} />
      ))}
    </div>
  );
}

export function DrawChild() {
  const ctx = useActivity<ActivityOf<"draw">>();
  const photographed = (label: string) => ctx.evidence.some((e) => e.kind === "photo" && e.caption === label);
  return (
    <div className="flex flex-col gap-5">
      <Prompt>{ctx.activity.prompt}</Prompt>
      <div className="rounded-2xl border-[3px] border-dashed border-ink bg-highlight/30 p-5 font-reading text-2xl leading-relaxed">
        Draw on paper with your pencils and crayons.
      </div>
      <ul className="flex flex-col gap-3">
        {ctx.activity.canvases.map((c) => (
          <li key={c} className="flex items-center gap-4 rounded-2xl bg-surface-2 px-5 py-4 font-reading text-3xl">
            {photographed(c) ? (
              <TickIcon className="h-9 w-9 shrink-0 text-good" />
            ) : (
              <span className="h-8 w-8 shrink-0 rounded-full border-[3px] border-ink" aria-hidden="true" />
            )}
            {c}
            {photographed(c) && <span className="ml-auto text-xl text-good">done</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DrawTeacher() {
  const ctx = useActivity<ActivityOf<"draw">>();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Drawn on paper. Photograph each picture and it ticks off on {ctx.childName}&apos;s screen.
      </p>
      <ActivityPhotos labels={ctx.activity.canvases} />
    </div>
  );
}

export function ChallengeChild() {
  const ctx = useActivity<ActivityOf<"challenge">>();
  const r = ctx.results.get(ctx.activity.text);
  return (
    <div className="flex flex-col items-start gap-5">
      <p className={cx("whitespace-pre-line font-reading leading-snug", ctx.activity.text.length > 160 ? "text-2xl" : "text-3xl")}>{ctx.activity.text}</p>
      {r?.correctNow ? (
        <span className="flex items-center gap-3 font-reading text-4xl font-bold text-good">
          <StarIcon className="h-12 w-12" /> Brilliant!
        </span>
      ) : (
        <button type="button" className={kidButton("bg-highlight")} onClick={() => ctx.log({ kind: "answer", item: ctx.activity.text, value: "done" })}>
          I did it!
        </button>
      )}
      <KidMark r={r?.correctNow ? undefined : r} />
    </div>
  );
}

export function InfoView() {
  const ctx = useActivity<ActivityOf<"info">>();
  const child = ctx.role === "child";
  return (
    <div className={cx("flex flex-col gap-3", child && "font-reading text-2xl")}>
      {ctx.activity.text && <p className="whitespace-pre-line leading-relaxed">{ctx.activity.text}</p>}
      {ctx.activity.bullets && (
        <ul className="flex flex-col gap-1.5">
          {ctx.activity.bullets.map((b) => (
            <li key={b}>• {b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
