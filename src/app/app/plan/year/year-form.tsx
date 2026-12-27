"use client";

import { useActionState, useState, type ReactNode } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { inputStyles } from "@/components/ui";
import { saveYear } from "../actions";

type Term = { id: string; name: string; kind: string; startsOn: string; endsOn: string };

const row = "grid-cols-2 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_4.5rem]";

function Cell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 text-sm font-semibold ${label === "Name" || label === "Type" ? "col-span-2 sm:col-span-1" : ""}`}>
      <span className="md:sr-only">{label}</span>
      {children}
    </label>
  );
}

export function YearForm(props: { yearId: string; label: string; startsOn: string; endsOn: string; terms: Term[]; disabled: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveYear.bind(null, props.yearId), {});
  const [adding, setAdding] = useState(false);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setAdding(false);
  }
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-4">
      <fieldset disabled={props.disabled} className="flex min-w-0 flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 font-semibold">
            Name
            <input name="label" defaultValue={props.label} className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            First day
            <input name="yearStart" type="date" defaultValue={props.startsOn} className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            Last day
            <input name="yearEnd" type="date" defaultValue={props.endsOn} className={inputStyles} />
          </label>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-lg font-bold">Terms and holidays</h3>
          <div className={`${row} hidden text-sm font-semibold text-muted md:grid`} aria-hidden="true">
            <span>Name</span>
            <span>Type</span>
            <span>First day</span>
            <span>Last day</span>
            <span>Remove</span>
          </div>
          <ul className="flex flex-col gap-3 md:gap-1">
            {[...props.terms, ...(adding ? [{ id: "new", name: "", kind: "holiday", startsOn: "", endsOn: "" }] : [])].map((t) => (
              <li key={t.id} className={`${row} grid items-end rounded-xl border-2 border-line p-3 md:items-center md:border-0 md:p-1.5 ${t.kind === "holiday" ? "bg-surface-2" : ""}`}>
                <input type="hidden" name="termId" value={t.id} />
                <Cell label="Name">
                  <input name={`name:${t.id}`} defaultValue={t.name} placeholder="e.g. Family holiday" className={inputStyles} />
                </Cell>
                <Cell label="Type">
                  <select name={`kind:${t.id}`} defaultValue={t.kind} className={inputStyles}>
                    <option value="half_term">Teaching</option>
                    <option value="holiday">Holiday</option>
                  </select>
                </Cell>
                <Cell label="First day">
                  <input name={`start:${t.id}`} type="date" defaultValue={t.startsOn} className={inputStyles} />
                </Cell>
                <Cell label="Last day">
                  <input name={`end:${t.id}`} type="date" defaultValue={t.endsOn} className={inputStyles} />
                </Cell>
                {t.id !== "new" && (
                  <label className="col-span-2 flex min-h-11 items-center gap-2 md:col-span-1 md:justify-center">
                    <input name={`remove:${t.id}`} type="checkbox" aria-label={`Remove ${t.name}`} className="h-5 w-5 accent-[var(--accent)]" />
                    <span className="md:hidden">Remove when I save</span>
                  </label>
                )}
              </li>
            ))}
          </ul>
        </div>
        {!adding && !props.disabled && (
          <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-11 items-center self-start font-semibold underline">
            Add a holiday or day off
          </button>
        )}
        <FormMessage state={state} />
        {!props.disabled && <SubmitButton>Save the year</SubmitButton>}
      </fieldset>
    </KeepForm>
  );
}
