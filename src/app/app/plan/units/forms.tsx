"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { inputStyles } from "@/components/ui";
import { SUBJECTS } from "@/activities/schema";
import { niceDate } from "@/lib/dates";
import { SUBJECT_NAMES } from "@/activities/subjects";
import { assignUnit, createUnitAction } from "../actions";

export function NewUnitForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createUnitAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[12rem_1fr]">
        <label className="flex flex-col gap-1 font-semibold">
          Subject
          <select name="subject" defaultValue="history" className={inputStyles}>
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {SUBJECT_NAMES[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          What&apos;s the topic?
          <input name="title" required placeholder="e.g. Toys past and present" className={inputStyles} />
        </label>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending="Creating…">Create unit</SubmitButton>
    </KeepForm>
  );
}

export function AssignForm(props: { unitId: string; kids: { id: string; name: string }[]; today: string; terms: { name: string; startsOn: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(assignUnit.bind(null, props.unitId), {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 font-semibold">
          For
          <select name="childId" className={inputStyles}>
            {props.kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-semibold">
          Starting
          <input name="startsOn" type="date" defaultValue={props.today} list={`terms-${props.unitId}`} required className={inputStyles} />
          <datalist id={`terms-${props.unitId}`}>
            {props.terms.map((t) => (
              <option key={t.name + t.startsOn} value={t.startsOn}>
                {t.name}
              </option>
            ))}
          </datalist>
        </label>
      </div>
      {props.terms.length > 0 && <p className="text-sm text-muted">Handy dates: {props.terms.map((t) => `${t.name} starts ${niceDate(t.startsOn, { day: "numeric", month: "short" })}`).join(", ")}.</p>}
      <FormMessage state={state} />
      <SubmitButton pending="Planning…">Add to the calendar</SubmitButton>
    </KeepForm>
  );
}
