"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Field, inputStyles } from "@/components/ui";
import { forgotPasswordAction } from "./actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <Field label="Email" name="email">
        <input id="email" name="email" type="email" autoComplete="email" className={inputStyles} required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending="Sending…">Send me a link</SubmitButton>
    </KeepForm>
  );
}
