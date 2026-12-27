"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Field, inputStyles } from "@/components/ui";
import { deleteHouseholdAction } from "./actions";

export function DeleteHouseholdForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteHouseholdAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex max-w-lg flex-col gap-4">
      <Field label={`Type "${name}" to confirm`} name="confirm">
        <input id="confirm" name="confirm" autoComplete="off" required className={inputStyles} />
      </Field>
      <Field label="Your password" name="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputStyles} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton variant="danger" pending="Deleting…">
        Delete this household
      </SubmitButton>
    </KeepForm>
  );
}
