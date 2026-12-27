"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Field, cx, inputStyles, linkStyles } from "@/components/ui";
import { startReadyPlan } from "./actions";

export function StartPlan({ stage, level, childId, childName, today, hasTimetable }: { stage: string; level: string; childId: string; childName: string; today: string; hasTimetable: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(startReadyPlan.bind(null, stage, level), {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-4">
      <input type="hidden" name="childId" value={childId} />
      <Field label="Start on" name="start" hint="Lessons go into the calendar from this day, in order. Holidays are skipped.">
        <input id="start" name="start" type="date" min={today} defaultValue={today} required className={`${inputStyles} sm:max-w-60`} />
      </Field>
      {hasTimetable && (
        <label className="flex items-start gap-3">
          <input type="checkbox" name="timetable" value="1" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="font-semibold">Change {childName}&apos;s timetable to match this plan</span>
            <span className="block text-sm text-muted">Best if you&apos;re starting fresh. Otherwise lessons go into the spaces {childName} has now.</span>
          </span>
        </label>
      )}
      <FormMessage state={state} />
      {state.ok ? (
        <Link href={`/app/plan?child=${childId}`} className={cx(linkStyles, "self-start")}>
          See {childName}&apos;s calendar
        </Link>
      ) : (
        <SubmitButton pending="Adding the lessons…">{`Use this plan for ${childName}`}</SubmitButton>
      )}
    </KeepForm>
  );
}
