"use client";

import { useActionState, useState } from "react";
import { Button, Field, Notice, inputStyles } from "@/components/ui";
import { KeepForm, SubmitButton } from "@/components/forms";
import { importPackAction, pairScreen, type ImportState } from "./actions";

export function PairButton({ childId, childName }: { childId: string; childName: string }) {
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        type="button"
        onClick={async () => {
          const r = await pairScreen(childId);
          if (r.code && r.expiresAt) setCode({ code: r.code, expiresAt: r.expiresAt });
          else setError(r.error ?? "Couldn't make a code.");
        }}
      >
        Pair a screen for {childName}
      </Button>
      {code && (
        <div className="rounded-xl bg-surface-2 p-4">
          <p className="text-sm text-muted">
            On {childName}&apos;s device, open the web browser, go to <strong className="break-all text-ink">{location.host}/child</strong> and type this code:
          </p>
          <p className="my-2 font-mono text-4xl font-bold tracking-[0.25em]" aria-live="polite">
            {code.code}
          </p>
          <p className="text-sm text-muted">The code works once, until {new Date(code.expiresAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.</p>
        </div>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
    </div>
  );
}

export function ImportForm({ kids, today, dateLabel = "Date", dateHint = "Leave blank to use the date in the file.", showScreen = true, childId, fileLabel = "Lesson file", fileHint = "A planning workbook (.xlsx), a spreadsheet of lessons (.csv) or a lesson pack (.json).", workbook = false }: { kids: { id: string; name: string }[]; today: string; dateLabel?: string; dateHint?: string; showScreen?: boolean; childId?: string; fileLabel?: string; fileHint?: string; workbook?: boolean }) {
  const [state, action, pending] = useActionState<ImportState, FormData>(importPackAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-4">
      <Field label={fileLabel} name="file" hint={fileHint}>
        <input id="file" name="file" type="file" accept=".xlsx,.csv,.json,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className={inputStyles} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="For" name="childId">
          <select id="childId" name="childId" defaultValue={childId} className={inputStyles}>
            {kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={dateLabel} name="date" hint={dateHint}>
          <input id="date" name="date" type="date" defaultValue={today} className={inputStyles} />
        </Field>
      </div>
      {showScreen && (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" name="putOnScreen" value="1" defaultChecked className="h-5 w-5 accent-[var(--accent)]" />
          Put it on their screen now (for a single day)
        </label>
      )}
      {workbook && (
        <label className="flex items-start gap-3">
          <input type="checkbox" name="replaceTimetable" value="1" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="font-semibold">Use the timetable in the workbook too</span>
            <span className="block text-sm text-muted">Replaces their timetable in the app. Leave this empty if you haven&apos;t changed it.</span>
          </span>
        </label>
      )}
      {state.message && (
        <Notice tone={state.ok ? "good" : "bad"}>
          {state.message}
          {state.errors && (
            <ul className="mt-2 list-disc pl-5 font-normal">
              {state.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </Notice>
      )}
      <SubmitButton pending="Loading…">Load lessons</SubmitButton>
    </KeepForm>
  );
}
