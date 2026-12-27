"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, cx, inputStyles } from "@/components/ui";
import { FormMessage, SubmitButton, type FormState } from "@/components/forms";
import { SUBJECTS } from "@/activities/schema";
import { SUBJECT_NAMES as SUBJECT_NAME, subjectHex } from "@/activities/subjects";
import { KIND_COLOUR, clash, fromMin, snap, toMin, weeklyCoverage } from "@/plan/timetable";
import { copyDay, deleteSlot, deleteTemplate, placeBlock, saveTemplate, setDayHours, updateBlock } from "../actions";

export type SlotView = {
  id: string;
  weekday: number;
  startsAt: string;
  minutes: number;
  kind: string;
  subject: string | null;
  label: string | null;
  colour: string | null;
  alsoSubjects: string[];
};
export type TemplateView = { id: string; kind: string; subject: string | null; label: string; minutes: number; colour: string | null; alsoSubjects: string[] };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const GROUPS = [
  { id: "lesson", name: "Lessons", match: (t: TemplateView) => t.kind === "lesson" && t.alsoSubjects.length === 0 },
  { id: "compound", name: "Compound lessons", match: (t: TemplateView) => t.kind === "lesson" && t.alsoSubjects.length > 0 },
  { id: "break", name: "Breaks", match: (t: TemplateView) => t.kind === "break" },
  { id: "routine", name: "Routines", match: (t: TemplateView) => t.kind === "routine" },
] as const;
const PPM = 1.6; // pixels per minute
const BLOCK_INK = "#1d1d1b"; // blocks are pastel in every theme, so their text stays dark

const nameOf = (b: { kind: string; subject: string | null; label: string | null }) => b.label || (b.subject ? SUBJECT_NAME[b.subject] : "Block");
const colourOf = (b: { kind: string; subject: string | null; colour: string | null }) =>
  b.colour ?? (b.kind === "lesson" ? subjectHex(b.subject) : KIND_COLOUR[b.kind as "break" | "routine"] ?? "#cccccc");

type Preview = { weekday: number; start: number; minutes: number };
type Drag =
  | { mode: "move" | "resize"; id: string; grab: number; x0: number; y0: number; moved: boolean; preview: Preview | null }
  | { mode: "new"; template: TemplateView; grab: number; x0: number; y0: number; moved: boolean; preview: Preview | null };

export function TimetableEditor(props: {
  childId: string;
  childName: string;
  slots: SlotView[];
  templates: TemplateView[];
  canEdit: boolean;
  tiers: Record<string, { tier: string; inSchool: string }>;
  keyStage: string;
  hours: { start: string; end: string };
}) {
  const { childId, canEdit } = props;
  const [slots, setSlots] = useState(props.slots);
  const [seen, setSeen] = useState(props.slots);
  if (props.slots !== seen) {
    setSeen(props.slots);
    setSlots(props.slots);
  }
  // The live drag sits in a ref (read by window listeners) and is mirrored into state to render.
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState<SlotView | null>(null);
  const [placing, setPlacing] = useState<TemplateView | null>(null);
  const [templateEdit, setTemplateEdit] = useState<TemplateView | "new" | null>(null);
  const [weekends, setWeekends] = useState(() => slots.some((s) => s.weekday > 5));
  const cols = useRef<(HTMLDivElement | null)[]>([]);

  const days = [1, 2, 3, 4, 5, ...(weekends ? [6, 7] : [])];
  const starts = slots.map((s) => toMin(s.startsAt));
  const ends = slots.map((s) => toMin(s.startsAt) + s.minutes);
  const from = Math.max(0, Math.min(toMin(props.hours.start), ...starts.map((m) => Math.floor(m / 60) * 60 - 60)));
  const to = Math.min(24 * 60, Math.max(toMin(props.hours.end), ...ends.map((m) => Math.ceil(m / 60) * 60 + 60)));
  const height = (to - from) * PPM;

  const locate = (x: number, y: number, grab: number) => {
    for (const d of days) {
      const el = cols.current[d];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top - 20 && y <= r.bottom + 20) {
        const start = snap(from + (y - r.top) / PPM - grab);
        return { weekday: d, start: Math.max(from, Math.min(start, to - 5)), top: r.top };
      }
    }
    return null;
  };

  const blocked = (p: Preview, id?: string) => clash(slots, { id, weekday: p.weekday, startsAt: fromMin(p.start), minutes: p.minutes });

  async function finish(d: Drag) {
    if (!d.moved) {
      if (d.mode === "new") setPlacing(d.template);
      else setEditing(slots.find((s) => s.id === d.id) ?? null);
      return;
    }
    const p = d.preview;
    if (!p) return;
    const id = d.mode === "new" ? undefined : d.id;
    const hit = blocked(p, id);
    if (hit) return setMessage(`That overlaps ${nameOf(hit as SlotView)}. Try another time.`);
    setMessage(null);
    if (d.mode === "new") {
      const temp: SlotView = {
        id: `new-${Date.now()}`,
        weekday: p.weekday,
        startsAt: fromMin(p.start),
        minutes: p.minutes,
        kind: d.template.kind,
        subject: d.template.subject,
        label: d.template.label,
        colour: d.template.colour,
        alsoSubjects: d.template.alsoSubjects,
      };
      setSlots((s) => [...s, temp]);
      const r = await placeBlock(childId, d.template.id, p.weekday, fromMin(p.start));
      if (r.error) {
        setSlots((s) => s.filter((x) => x.id !== temp.id));
        setMessage(r.error);
      } else if (r.id) {
        // Swap in the real id straight away so the block can be dragged again at once.
        setSlots((s) => s.map((x) => (x.id === temp.id ? { ...x, id: r.id! } : x)));
      }
      return;
    }
    const before = slots;
    setSlots((s) => s.map((x) => (x.id === d.id ? { ...x, weekday: p.weekday, startsAt: fromMin(p.start), minutes: p.minutes } : x)));
    const r = await updateBlock(childId, d.id, { weekday: p.weekday, startsAt: fromMin(p.start), minutes: p.minutes });
    if (r.error) {
      setSlots(before);
      setMessage(r.error);
    }
  }

  // Handlers attached at pointer-down read the latest render's values through this ref.
  const latest = useRef({ slots, from, locate, finish });
  useEffect(() => {
    latest.current = { slots, from, locate, finish };
  });

  // Window listeners go on the moment the pointer goes down, so no movement is missed and a
  // quick release always ends the drag.
  const begin = (e: React.PointerEvent, start: Drag) => {
    if (!canEdit || e.button !== 0) return;
    e.preventDefault();
    setPointer({ x: e.clientX, y: e.clientY });
    setDrag(start);
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const { slots: cur, from: top, locate: find } = latest.current;
      setPointer({ x: ev.clientX, y: ev.clientY });
      const moved = d.moved || Math.abs(ev.clientX - d.x0) + Math.abs(ev.clientY - d.y0) > 4;
      if (d.mode === "resize") {
        const s = cur.find((x) => x.id === d.id);
        const el = s && cols.current[s.weekday];
        if (!s || !el) return;
        const end = snap(top + (ev.clientY - el.getBoundingClientRect().top) / PPM);
        setDrag({ ...d, moved, preview: { weekday: s.weekday, start: toMin(s.startsAt), minutes: Math.max(5, end - toMin(s.startsAt)) } });
        return;
      }
      const at = find(ev.clientX, ev.clientY, d.grab);
      const minutes = d.mode === "new" ? d.template.minutes : (cur.find((x) => x.id === d.id)?.minutes ?? 30);
      setDrag({ ...d, moved, preview: at ? { weekday: at.weekday, start: at.start, minutes } : null });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const d = dragRef.current;
      setDrag(null);
      setPointer(null);
      if (d) void latest.current.finish(d);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const preview = drag?.moved ? drag.preview : null;
  const previewBad = preview ? Boolean(blocked(preview, drag?.mode === "new" ? undefined : drag?.id)) : false;
  const dragging = drag?.mode === "new" ? drag.template : drag ? slots.find((s) => s.id === (drag as { id: string }).id) : undefined;

  return (
    <div className={cx("grid gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]", drag?.moved && "select-none")}>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-muted">{canEdit ? "Drag blocks to move them, drag a block's bottom edge to change its length, tap one to edit it." : "View only."}</p>
          {canEdit && <DayHours childId={childId} hours={props.hours} onError={setMessage} />}
          <button type="button" onClick={() => setWeekends(!weekends)} className="font-semibold underline">
            {weekends ? "Hide weekends" : "Show weekends"}
          </button>
        </div>
        <p aria-live="polite" className={cx("min-h-6 text-sm font-semibold", message ? "text-bad" : "")}>
          {message}
        </p>
        <div className="card overflow-x-auto !p-3">
          <div className="grid min-w-[34rem]" style={{ gridTemplateColumns: `3.25rem repeat(${days.length}, minmax(0, 1fr))` }}>
            <div />
            {days.map((d) => (
              <div key={d} className="pb-2 text-center font-bold">
                {DAYS[d - 1]}
              </div>
            ))}
            <div className="relative" style={{ height }}>
              {Array.from({ length: (to - from) / 60 + 1 }, (_, i) => (
                <span key={i} className="absolute right-2 -translate-y-1/2 text-xs tabular-nums text-muted" style={{ top: i * 60 * PPM }}>
                  {fromMin(from + i * 60)}
                </span>
              ))}
            </div>
            {days.map((d) => (
              <div
                key={d}
                ref={(el) => {
                  cols.current[d] = el;
                }}
                className="relative border-l border-line"
                style={{
                  height,
                  backgroundImage: `repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px ${30 * PPM}px)`,
                }}
              >
                {slots
                  .filter((s) => s.weekday === d)
                  .map((s) => {
                    const isDragged = drag && drag.mode !== "new" && drag.id === s.id && drag.moved;
                    const pending = s.id.startsWith("new-");
                    const top = (toMin(s.startsAt) - from) * PPM;
                    const h = s.minutes * PPM;
                    return (
                      <div
                        key={s.id}
                        data-pending={pending || undefined}
                        className={cx("group absolute inset-x-1 overflow-hidden rounded-lg shadow-sm", isDragged && "opacity-30", pending && "pointer-events-none opacity-70")}
                        style={{ top: top + 1, height: Math.max(h - 2, 14), background: colourOf(s), color: BLOCK_INK }}
                      >
                        <button
                          type="button"
                          onPointerDown={(e) => begin(e, { mode: "move", id: s.id, grab: (e.clientY - e.currentTarget.getBoundingClientRect().top) / PPM, x0: e.clientX, y0: e.clientY, moved: false, preview: null })}
                          onClick={(e) => {
                            if (e.detail === 0) setEditing(s);
                          }}
                          aria-label={`${nameOf(s)}, ${DAYS[s.weekday - 1]} ${s.startsAt} for ${s.minutes} minutes${alsoText(s.alsoSubjects)}. Edit`}
                          title={`${nameOf(s)}, ${s.startsAt}–${fromMin(toMin(s.startsAt) + s.minutes)}`}
                          className={cx(
                            "flex h-full w-full touch-none flex-col items-start px-2 pr-5 text-left leading-tight",
                            h < 24 ? "justify-center py-0 text-[10px]" : "py-0.5 text-xs leading-[14px]",
                            canEdit ? "cursor-grab" : "cursor-default",
                          )}
                        >
                          <span className={cx("w-full truncate", s.kind === "lesson" && "font-bold")}>{nameOf(s)}</span>
                          {h >= 30 && (
                            <span className="w-full truncate tabular-nums opacity-75">
                              {s.startsAt} · {s.minutes} min
                            </span>
                          )}
                          {s.alsoSubjects.length > 0 && (
                            <span className="absolute bottom-1 right-1 flex gap-0.5" aria-hidden="true">
                              {s.alsoSubjects.map((a) => (
                                <span key={a} className="h-2.5 w-2.5 rounded-full border border-black/30" style={{ background: subjectHex(a) }} />
                              ))}
                            </span>
                          )}
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              aria-label={`Remove ${nameOf(s)} on ${DAYS[s.weekday - 1]}`}
                              onClick={async () => {
                                setSlots((x) => x.filter((y) => y.id !== s.id));
                                await deleteSlot(childId, s.id);
                              }}
                              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-md bg-white/60 text-[11px] leading-none opacity-100 hover:bg-white focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
                            >
                              ✕
                            </button>
                            <div
                              aria-hidden="true"
                              onPointerDown={(e) => begin(e, { mode: "resize", id: s.id, grab: 0, x0: e.clientX, y0: e.clientY, moved: false, preview: null })}
                              className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize touch-none bg-black/0 hover:bg-black/15"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                {preview && preview.weekday === d && (
                  <div
                    className={cx("pointer-events-none absolute inset-x-1 z-10 rounded-lg border-2 border-dashed px-2 py-1 text-xs font-bold", previewBad ? "border-bad bg-bad-soft text-bad" : "border-ink")}
                    style={{
                      top: (preview.start - from) * PPM + 1,
                      height: Math.max(preview.minutes * PPM - 2, 14),
                      background: previewBad ? undefined : dragging ? colourOf(dragging) : undefined,
                      color: previewBad ? undefined : BLOCK_INK,
                    }}
                  >
                    {fromMin(preview.start)}–{fromMin(preview.start + preview.minutes)} {previewBad ? "overlaps" : dragging ? nameOf(dragging) : ""}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* On wide screens the palette stays in view while the week scrolls. */}
      <aside className="flex flex-col gap-4 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:self-start xl:overflow-y-auto xl:pb-2">
        {canEdit && (
          <div className="card flex flex-col gap-4 !p-4">
            <div>
              <h2 className="text-lg font-bold">Blocks</h2>
              <p className="text-sm text-muted">Drag one onto the week, or tap it to choose a day and time.</p>
            </div>
            {GROUPS.map((k) => (
              <div key={k.id} className="flex flex-col gap-2" role="group" aria-label={k.name}>
                <h3 className="text-sm font-bold uppercase tracking-wide text-muted">{k.name}</h3>
                {k.id === "compound" && <p className="-mt-1 text-xs text-muted">One subject leads; the others are taught along the way.</p>}
                <div className="flex flex-wrap gap-2">
                  {props.templates
                    .filter(k.match)
                    .map((t) => (
                      <span key={t.id} className="group inline-flex items-stretch overflow-hidden rounded-lg shadow-sm" style={{ background: colourOf(t), color: BLOCK_INK }}>
                        <button
                          type="button"
                          onPointerDown={(e) => begin(e, { mode: "new", template: t, grab: 5, x0: e.clientX, y0: e.clientY, moved: false, preview: null })}
                          onClick={(e) => {
                            // Keyboard only; pointer taps are handled when the drag ends.
                            if (e.detail === 0) setPlacing(t);
                          }}
                          className="cursor-grab touch-none px-2.5 py-1.5 text-left text-sm"
                          aria-label={`${t.label}, ${t.minutes} minutes${alsoText(t.alsoSubjects)}. Place on the timetable`}
                        >
                          <span className="font-semibold">{t.label}</span> <span className="opacity-70">{t.minutes}m</span>
                          {t.alsoSubjects.length > 0 && <span className="ml-1 text-xs opacity-70">+{t.alsoSubjects.map((a) => SUBJECT_NAME[a]).join(", ")}</span>}
                        </button>
                        <button type="button" onClick={() => setTemplateEdit(t)} aria-label={`Edit the ${t.label} block`} className="border-l border-black/10 px-1.5 text-xs hover:bg-white/40">
                          ✎
                        </button>
                      </span>
                    ))}
                </div>
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setTemplateEdit("new")}>
              Make a new block
            </Button>
          </div>
        )}
        <Coverage slots={slots} tiers={props.tiers} childName={props.childName} keyStage={props.keyStage} />
        {canEdit && <CopyDay childId={childId} onDone={setMessage} />}
      </aside>

      {drag?.mode === "new" && drag.moved && !drag.preview && pointer && (
        <div className="pointer-events-none fixed z-50 rounded-lg px-2.5 py-1.5 text-sm font-semibold shadow-lg" style={{ left: pointer.x + 8, top: pointer.y + 8, background: colourOf(drag.template), color: BLOCK_INK }}>
          {drag.template.label}
        </div>
      )}

      <EditBlockDialog slot={editing} childId={childId} onClose={() => setEditing(null)} onError={setMessage} />
      <PlaceDialog template={placing} childId={childId} onClose={() => setPlacing(null)} onError={setMessage} />
      <TemplateDialog template={templateEdit} onClose={() => setTemplateEdit(null)} />
    </div>
  );
}

function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content className="card fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto !p-6 text-ink">
          <Dialog.Title className="text-xl font-bold">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function EditBlockDialog({ slot, childId, onClose, onError }: { slot: SlotView | null; childId: string; onClose: () => void; onError: (m: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!slot) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;
  return (
    <Modal open onClose={onClose} title={nameOf(slot)}>
      <form
        key={slot.id}
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setBusy(true);
          const r = await updateBlock(childId, slot.id, {
            weekday: Number(f.get("weekday")),
            startsAt: String(f.get("startsAt")),
            minutes: Number(f.get("minutes")),
            label: f.has("label") ? String(f.get("label")) : undefined,
            also: f.getAll("also").map(String),
          });
          setBusy(false);
          if (r.error) setError(r.error);
          else {
            onError(null);
            onClose();
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 font-semibold">
            Day
            <select name="weekday" defaultValue={slot.weekday} className={inputStyles}>
              {DAYS.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Starts
            <input name="startsAt" type="time" step={300} defaultValue={slot.startsAt} required className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Minutes
            <input name="minutes" type="number" min={5} max={480} step={5} defaultValue={slot.minutes} required className={inputStyles} />
          </label>
        </div>
        <label className="flex flex-col gap-1 font-semibold">
          {slot.kind === "lesson" ? `Name (optional, shown instead of ${SUBJECT_NAME[slot.subject ?? "other"]})` : "Name"}
          <input name="label" defaultValue={slot.label ?? ""} maxLength={60} className={inputStyles} />
        </label>
        <AlsoPicker primary={slot.subject} selected={slot.alsoSubjects} />
        {error && (
          <p role="alert" className="font-semibold text-bad">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            className="text-bad underline"
            onClick={async () => {
              await deleteSlot(childId, slot.id);
              onClose();
            }}
          >
            Remove from {DAYS[slot.weekday - 1]}
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PlaceDialog({ template, childId, onClose, onError }: { template: TemplateView | null; childId: string; onClose: () => void; onError: (m: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!template) return <Modal open={false} onClose={onClose} title="">{null}</Modal>;
  return (
    <Modal open onClose={onClose} title={`Place ${template.label} (${template.minutes} min)`}>
      <form
        key={template.id}
        className="flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ds = f.getAll("day").map(Number);
          if (!ds.length) return setError("Pick at least one day.");
          setBusy(true);
          const problems: string[] = [];
          for (const d of ds) {
            const r = await placeBlock(childId, template.id, d, String(f.get("startsAt")));
            if (r.error) problems.push(`${DAYS[d - 1]}: ${r.error}`);
          }
          setBusy(false);
          if (problems.length) setError(problems.join(" "));
          else {
            onError(null);
            onClose();
          }
        }}
      >
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1.5 font-semibold">Days</legend>
          {DAYS.map((d, i) => (
            <label key={d} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 border-line px-3 has-[:checked]:border-accent">
              <input type="checkbox" name="day" value={i + 1} className="h-4 w-4" />
              {d.slice(0, 3)}
            </label>
          ))}
        </fieldset>
        <label className="flex flex-col gap-1 font-semibold">
          Starts
          <input name="startsAt" type="time" step={300} defaultValue="09:00" required className={inputStyles} />
        </label>
        {error && (
          <p role="alert" className="font-semibold text-bad">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="self-start">
          {busy ? "Placing…" : "Place it"}
        </Button>
      </form>
    </Modal>
  );
}

function TemplateDialog({ template, onClose }: { template: TemplateView | "new" | null; onClose: () => void }) {
  const t = template === "new" ? null : template;
  const [state, action] = useActionState<FormState, FormData>(async (prev: FormState, fd: FormData) => {
    const r = await saveTemplate(prev, fd);
    if (r.ok) onClose();
    return r;
  }, {});
  const [kind, setKind] = useState(t?.kind ?? "lesson");
  const [seenTemplate, setSeenTemplate] = useState(template);
  if (template !== seenTemplate) {
    setSeenTemplate(template);
    setKind(t?.kind ?? "lesson");
  }
  return (
    <Modal open={template !== null} onClose={onClose} title={t ? `Edit ${t.label}` : "Make a new block"}>
      <form action={action} className="flex flex-col gap-4" key={t?.id ?? "new"}>
        {t && <input type="hidden" name="id" value={t.id} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 font-semibold">
            Type
            <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputStyles}>
              <option value="lesson">Lesson</option>
              <option value="break">Break</option>
              <option value="routine">Routine</option>
            </select>
          </label>
          {kind === "lesson" && (
            <label className="flex flex-col gap-1 font-semibold">
              Subject
              <select name="subject" defaultValue={t?.subject ?? "phonics"} className={inputStyles}>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {SUBJECT_NAME[s]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
          <label className="flex flex-col gap-1 font-semibold">
            Name
            <input name="label" required maxLength={60} defaultValue={t?.label ?? ""} placeholder={kind === "lesson" ? "e.g. Phonics" : "e.g. Snack"} className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Minutes
            <input name="minutes" type="number" min={5} max={480} step={5} required defaultValue={t?.minutes ?? 30} className={inputStyles} />
          </label>
        </div>
        <AlsoPicker primary={null} selected={t?.alsoSubjects ?? []} />
        <p className="-mt-2 text-xs text-muted">A lesson with extra subjects is a compound lesson and sits in that group. The subject above leads.</p>
        <label className="flex items-center gap-3 font-semibold">
          Colour
          <input name="colour" type="color" defaultValue={t?.colour ?? (kind === "lesson" ? "#5b9bd8" : kind === "break" ? KIND_COLOUR.break : KIND_COLOUR.routine)} className="h-11 w-16 cursor-pointer rounded-lg border-2 border-line" />
        </label>
        <FormMessage state={state} />
        <div className="flex flex-wrap justify-between gap-3">
          {t ? (
            <Button
              type="button"
              variant="ghost"
              className="text-bad underline"
              onClick={async () => {
                await deleteTemplate(t.id);
                onClose();
              }}
            >
              Delete this block
            </Button>
          ) : (
            <span />
          )}
          <SubmitButton>{t ? "Save" : "Make it"}</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function CopyDay({ childId, onDone }: { childId: string; onDone: (m: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card flex flex-col gap-3 !p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        const r = await copyDay(childId, Number(f.get("from")), f.getAll("to").map(Number));
        setBusy(false);
        onDone(r.error ?? null);
      }}
    >
      <h2 className="text-lg font-bold">Copy a day</h2>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Copy
        <select name="from" defaultValue={1} className={inputStyles}>
          {DAYS.map((d, i) => (
            <option key={d} value={i + 1}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="mb-1 text-sm font-semibold">onto (replacing what&apos;s there)</legend>
        {DAYS.map((d, i) => (
          <label key={d} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-line px-2 text-sm has-[:checked]:border-accent">
            <input type="checkbox" name="to" value={i + 1} className="h-4 w-4" />
            {d.slice(0, 3)}
          </label>
        ))}
      </fieldset>
      <Button type="submit" variant="secondary" disabled={busy}>
        {busy ? "Copying…" : "Copy"}
      </Button>
    </form>
  );
}

function Coverage({ slots, tiers, childName, keyStage }: { slots: SlotView[]; tiers: Record<string, { tier: string; inSchool: string }>; childName: string; keyStage: string }) {
  const time = weeklyCoverage(slots);
  const missing = (t: string) => Object.entries(tiers).filter(([s, r]) => r.tier === t && s !== "other" && !time.has(s)).map(([s]) => s);
  const essential = missing("essential");
  const recommended = missing("recommended");
  const covered = [...time.entries()].sort((a, b) => b[1].own + b[1].shared - (a[1].own + a[1].shared));
  const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}` : `${m}m`);
  return (
    <section className="card flex flex-col gap-3 !p-4" aria-labelledby="coverage">
      <h2 id="coverage" className="text-lg font-bold">
        Coverage
      </h2>
      <p className="text-xs text-muted">
        For {childName} at {keyStage}. No subject is a legal requirement in home education; this compares the week with what schools teach.
      </p>
      {essential.length === 0 && recommended.length === 0 ? (
        <p className="text-sm font-semibold text-good">Every essential and recommended subject has a slot.</p>
      ) : (
        <>
          {essential.length > 0 && (
            <div className="text-sm">
              <p className="font-bold text-bad">Essential, not in the week</p>
              <p>{essential.map((s) => SUBJECT_NAME[s]).join(", ")}</p>
            </div>
          )}
          {recommended.length > 0 && (
            <div className="text-sm">
              <p className="font-bold text-warn">Recommended, not in the week</p>
              <ul className="flex flex-col gap-1">
                {recommended.map((s) => (
                  <li key={s} title={tiers[s].inSchool}>
                    {SUBJECT_NAME[s]} <span className="text-xs text-muted">({tiers[s].inSchool})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {covered.length > 0 && (
        <div className="text-sm">
          <p className="font-bold">Time each week</p>
          <ul className="flex flex-col">
            {covered.map(([s, m]) => (
              <li key={s} className="flex justify-between gap-2">
                <span>{SUBJECT_NAME[s]}</span>
                <span className="tabular-nums text-muted">
                  {m.own ? fmt(m.own) : ""}
                  {m.own && m.shared ? " + " : ""}
                  {m.shared ? `${fmt(m.shared)} shared` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

const alsoText = (also: string[]) => (also.length ? `, also ${also.map((a) => SUBJECT_NAME[a]).join(" and ")}` : "");

function AlsoPicker({ primary, selected }: { primary: string | null; selected: string[] }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 font-semibold">Also counts towards (optional)</legend>
      <div className="flex flex-wrap gap-1.5">
        {SUBJECTS.filter((x) => x !== primary && x !== "other").map((x) => (
          <label key={x} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border-2 border-line px-2 text-sm has-[:checked]:border-accent has-[:checked]:bg-surface-2">
            <input type="checkbox" name="also" value={x} defaultChecked={selected.includes(x)} className="h-4 w-4" />
            {SUBJECT_NAME[x]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function DayHours({ childId, hours, onError }: { childId: string; hours: { start: string; end: string }; onError: (m: string | null) => void }) {
  const hourOptions = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => fromMin((lo + i) * 60));
  const save = async (start: string, end: string) => {
    const r = await setDayHours(childId, start, end);
    onError(r.error ?? null);
  };
  return (
    <span className="ml-auto flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5">
        Show the day from
        <select aria-label="Day starts" value={hours.start} onChange={(e) => save(e.target.value, hours.end)} className="rounded-lg border-2 border-line bg-surface px-2 py-1">
          {hourOptions(5, 12).map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5">
        to
        <select aria-label="Day ends" value={hours.end} onChange={(e) => save(hours.start, e.target.value)} className="rounded-lg border-2 border-line bg-surface px-2 py-1">
          {hourOptions(12, 23).map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
      </label>
    </span>
  );
}

