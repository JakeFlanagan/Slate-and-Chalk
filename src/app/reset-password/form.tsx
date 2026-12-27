"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Field, inputStyles } from "@/components/ui";
import { resetPasswordAction } from "./actions";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction.bind(null, token), {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <Field label="New password" name="password" hint="At least 10 characters. You'll be signed out everywhere else.">
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} className={inputStyles} required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Save new password</SubmitButton>
    </KeepForm>
  );
}
