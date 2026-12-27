"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { useActivity } from "../context";
import { itemsOf } from "../items";
import type { ActivityOf } from "../schema";
import type { WritingCheck } from "../writing";
import { KidMark, Prompt, StarIcon, TeacherItems, kidButton } from "./common";

function SpellRow({ n, parts, itemKey }: { n: number; parts: string[]; itemKey: string }) {
  const ctx = useActivity<ActivityOf<"spell">>();
  const r = ctx.results.get(itemKey);
  const [boxes, setBoxes] = useState<string[]>(() => parts.map(() => ""));
  const [checked, setChecked] = useState<boolean[] | null>(null);
  const done = r?.correctNow;
  const check = async () => {
    await ctx.log({ kind: "answer", item: itemKey, value: boxes });
    setChecked(boxes.map((b, i) => b.trim().toLowerCase() === parts[i].toLowerCase()));
  };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2 p-3">
      <span className="w-8 font-reading text-2xl text-muted">{n}.</span>
      {parts.map((p, i) => (
        <input
          key={i}
          aria-label={`Word ${n}, sound ${i + 1}`}
          value={done ? p : boxes[i]}
          readOnly={done}
          maxLength={4}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => {
            const next = [...boxes];
            next[i] = e.target.value;
            setBoxes(next);
            setChecked(null);
          }}
          className={cx(
            "h-20 w-24 rounded-2xl border-4 bg-surface text-center font-reading text-4xl",
            done ? "border-good bg-good-soft" : checked ? (checked[i] ? "border-good" : "border-warn") : "border-ink",
          )}
        />
      ))}
      {done ? (
        <StarIcon className="h-12 w-12" />
      ) : (
        <button type="button" className={kidButton("min-h-14 text-2xl")} onClick={check} disabled={boxes.every((b) => !b.trim())}>
          Check
        </button>
      )}
      {!done && <KidMark r={r} />}
    </div>
  );
}

export function SpellChild() {
  const ctx = useActivity<ActivityOf<"spell">>();
  return (
    <div className="flex flex-col gap-4">
      <Prompt>{ctx.activity.prompt}</Prompt>
      {ctx.activity.items.map((parts, i) => (
        <SpellRow key={parts.join("")} n={i + 1} parts={parts} itemKey={parts.join("")} />
      ))}
    </div>
  );
}

export function SpellTeacher() {
  const ctx = useActivity<ActivityOf<"spell">>();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">Read these out in order. The child&apos;s screen shows only the boxes.</p>
      <TeacherItems items={itemsOf(ctx.activity)} />
    </div>
  );
}

function Checklist({ editable }: { editable: boolean }) {
  const ctx = useActivity<ActivityOf<"paper">>();
  const ticks = ctx.get<Record<string, boolean>>("checklist", {});
  return (
    <ul className="flex flex-col gap-2">
      {ctx.activity.checklist.map((c) => (
        <li key={c}>
          <label className={cx("flex items-center gap-3 rounded-2xl px-3 py-2", ctx.role === "child" ? "bg-surface-2 font-reading text-2xl" : "text-base")}>
            <input
              type="checkbox"
              checked={Boolean(ticks[c])}
              disabled={!editable}
              onChange={(e) => ctx.set("checklist", { ...ticks, [c]: e.target.checked })}
              className={ctx.role === "child" ? "h-8 w-8 accent-[var(--good)]" : "h-5 w-5 accent-[var(--good)]"}
            />
            {c}
          </label>
        </li>
      ))}
    </ul>
  );
}

export function PaperChild() {
  const ctx = useActivity<ActivityOf<"paper">>();
  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-2xl border-[3px] border-dashed border-ink bg-highlight/30 p-5 font-reading text-2xl leading-relaxed">
        {ctx.activity.prompt ?? "Write it on paper with a pencil."}
      </div>
      {ctx.activity.starters && (
        <div className="font-reading text-2xl">
          <p className="text-muted">You could start with:</p>
          <ul className="mt-2 flex flex-col gap-1.5 pl-1">
            {ctx.activity.starters.map((s) => (
              <li key={s}>• {s}</li>
            ))}
          </ul>
        </div>
      )}
      <Checklist editable />
    </div>
  );
}

export function PaperTeacher() {
  const ctx = useActivity<ActivityOf<"paper">>();
  const written = [...ctx.events].reverse().find((e) => e.kind === "written");
  const last = written?.value as { text: string; check?: WritingCheck } | undefined;
  const [text, setText] = useState(last?.text ?? "");
  return (
    <div className="flex flex-col gap-4">
      {ctx.activity.say && (
        <p className="rounded-xl bg-surface-2 p-3">
          <span className="text-sm text-muted">Say: </span>
          <span className="font-reading text-xl font-semibold">{ctx.activity.say}</span>
        </p>
      )}
      {ctx.activity.starters && <p className="text-sm text-muted">Starters on their screen: {ctx.activity.starters.join(" / ")}</p>}
      <div className="flex flex-col gap-2">
        <label htmlFor={`wrote-${ctx.lesson.lessonId}-${ctx.activity.id}`} className="font-semibold">
          What {ctx.childName} wrote
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id={`wrote-${ctx.lesson.lessonId}-${ctx.activity.id}`}
            value={text}
            disabled={!ctx.canEdit}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type it exactly as written, spelling and all"
            className="min-h-11 min-w-0 flex-1 rounded-xl border-2 border-line bg-surface px-3 font-reading text-lg"
          />
          {ctx.canEdit && (
            <button type="button" disabled={!text.trim()} onClick={() => ctx.log({ kind: "written", value: text })} className="h-11 rounded-xl bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50">
              Save
            </button>
          )}
        </div>
        {last?.check && (
          <div className="flex flex-wrap gap-2 text-sm">
            {last.check.exact && <Chip tone="good">Spelt right</Chip>}
            {last.check.misspellings.map((m) => (
              <Chip key={m.target} tone="warn">
                {m.target} → {m.wrote}
              </Chip>
            ))}
            {last.check.missing.length > 0 && <Chip tone="warn">left out: {last.check.missing.join(", ")}</Chip>}
            <Chip tone={last.check.capitalStart ? "good" : "warn"}>{last.check.capitalStart ? "capital letter" : "no capital letter"}</Chip>
            <Chip tone={last.check.fullStop ? "good" : "warn"}>{last.check.fullStop ? "full stop" : "no full stop"}</Chip>
          </div>
        )}
        {last && !last.check && <p className="text-sm text-good">Saved.</p>}
      </div>
      <div>
        <p className="mb-1 font-semibold">{ctx.childName}&apos;s checklist</p>
        <Checklist editable={ctx.canEdit} />
      </div>
    </div>
  );
}

function Chip({ tone, children }: { tone: "good" | "warn"; children: React.ReactNode }) {
  return <span className={cx("rounded-full px-2.5 py-1 font-semibold", tone === "good" ? "bg-good-soft text-good" : "bg-warn-soft text-warn")}>{children}</span>;
}
