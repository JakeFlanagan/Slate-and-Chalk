"use client";

import { useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { useActivity } from "../context";
import { itemsOf, type Item } from "../items";
import type { ItemResult } from "../scoring";

export function kidButton(extra?: string) {
  return cx(
    "inline-flex min-h-16 min-w-16 items-center justify-center rounded-2xl border-[3px] border-ink bg-surface px-5 font-reading text-3xl text-ink transition-transform active:scale-95 disabled:opacity-50",
    extra,
  );
}

export function TickIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12l5 5L20 6" />
    </svg>
  );
}

export function AgainIcon({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 12a8 8 0 1 0 3-6.2" />
      <path d="M4 4v5h5" />
    </svg>
  );
}

export function StarIcon({ className = "h-8 w-8", filled = true }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? "#f2b632" : "none"} stroke={filled ? "#8a6100" : "currentColor"} strokeWidth={1.4} strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2.8l2.8 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17l-5.6 3 1.1-6.2L2.9 9.4l6.3-.9z" />
    </svg>
  );
}

export function KidMark({ r }: { r?: ItemResult }) {
  if (!r || r.attempts.length === 0) return null;
  return r.correctNow ? (
    <span className="inline-flex items-center gap-1 font-reading text-2xl font-bold text-good">
      <TickIcon className="h-8 w-8" />
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 font-reading text-xl text-warn">
      <AgainIcon className="h-7 w-7" /> try again
    </span>
  );
}

export function describe(r?: ItemResult): { text: string; tone: "none" | "good" | "warn" | "bad" } {
  if (!r || r.attempts.length === 0) return r?.helped ? { text: "used help", tone: "warn" } : { text: "", tone: "none" };
  const wrong = r.attempts.filter((a) => !a.correct).map((a) => fmt(a.value)).filter(Boolean);
  if (r.firstGo) return { text: r.helped ? "first go, after help" : "first go", tone: "good" };
  if (r.correctNow) return { text: `${wrong.length ? `said ${wrong.join(", ")}, ` : ""}then right`, tone: "warn" };
  return { text: wrong.length ? `said ${wrong.join(", ")}` : "not yet", tone: "bad" };
}

function fmt(v: unknown): string {
  if (v == null) return "";
  if (Array.isArray(v)) return v.map((x) => String(x || "_")).join("·");
  if (typeof v === "object") return "";
  return String(v);
}

const tones = { none: "text-muted", good: "text-good", warn: "text-warn", bad: "text-bad" };

export function TeacherItems({ items, extra }: { items?: Item[]; extra?: (item: Item) => ReactNode }) {
  const ctx = useActivity();
  const list = items ?? itemsOf(ctx.activity);
  const latestTeacherMark = (key: string) =>
    [...ctx.events].reverse().find((e) => e.item === key && e.kind === "mark" && e.by === "teacher" && !isVoided(ctx.events, e.id));
  return (
    <ul className="flex flex-col divide-y divide-line">
      {list.map((it) => {
        const r = ctx.results.get(it.key);
        const d = describe(r);
        const last = latestTeacherMark(it.key);
        return (
          <li key={it.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
            <div className="min-w-0 flex-1">
              <span className="font-reading text-lg font-semibold">{it.label}</span>
              {it.answer && it.answer !== it.label && <span className="ml-2 text-sm text-muted">{it.answer}</span>}
              {it.parts && it.parts.length > 1 && !it.answer && <span className="ml-2 text-sm text-muted">{it.parts.join(" · ")}</span>}
              {extra?.(it)}
            </div>
            {d.text && <span className={cx("text-sm font-semibold", tones[d.tone])}>{d.text}</span>}
            {it.oral && ctx.canEdit && (
              <span className="flex gap-1.5">
                <button
                  type="button"
                  aria-label={`${it.label}: right`}
                  onClick={() => ctx.log({ kind: "mark", item: it.key, correct: true })}
                  className="h-11 w-12 rounded-xl bg-good-soft text-xl font-bold text-good"
                >
                  ✓
                </button>
                <button
                  type="button"
                  aria-label={`${it.label}: not yet`}
                  onClick={() => ctx.log({ kind: "mark", item: it.key, correct: false })}
                  className="h-11 w-12 rounded-xl bg-bad-soft text-xl font-bold text-bad"
                >
                  ✗
                </button>
                <button
                  type="button"
                  onClick={() => ctx.log({ kind: "help", item: it.key })}
                  className="h-11 rounded-xl border-2 border-line px-2.5 text-sm font-semibold"
                >
                  Helped
                </button>
                {last && (
                  <button
                    type="button"
                    onClick={() => ctx.log({ kind: "void", item: it.key, value: { voids: last.id } })}
                    className="h-11 rounded-xl px-2 text-sm underline"
                  >
                    Undo
                  </button>
                )}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function isVoided(events: { id: number; kind: string; value: unknown }[], id: number) {
  return events.some((e) => e.kind === "void" && (e.value as { voids?: number } | null)?.voids === id);
}

export function Prompt({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="font-reading text-2xl text-muted">{children}</p>;
}

export function ActivityPhotos({ labels }: { labels?: string[] }) {
  const ctx = useActivity();
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const photos = ctx.evidence.filter((e) => e.kind === "photo");
  const buttons = labels?.length ? labels : [ctx.activity.title];
  if (!ctx.canEdit && photos.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {photos.map((p) => (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="flex flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Photo: ${p.caption ?? ctx.activity.title}`} className="h-28 w-28 rounded-xl object-cover" />
              {labels && p.caption && <span className="max-w-28 truncate text-xs text-muted">{p.caption}</span>}
            </a>
          ))}
        </div>
      )}
      {ctx.canEdit && (
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-label="Choose a photo"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                setBusy(true);
                await ctx.upload(f, { kind: "photo", caption });
                setBusy(false);
              }
              e.target.value = "";
            }}
          />
          {buttons.map((b) => (
            <button
              key={b}
              type="button"
              disabled={busy}
              onClick={() => {
                setCaption(b);
                input.current?.click();
              }}
              className="min-h-11 rounded-xl border-2 border-accent px-4 text-sm font-semibold disabled:opacity-60"
            >
              {busy && caption === b ? "Uploading…" : labels?.length ? `Photo: ${b}` : "Add a photo of the paper"}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
