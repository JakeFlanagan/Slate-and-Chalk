"use client";

import { useActionState } from "react";
import { Field, inputStyles } from "@/components/ui";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { signInAction } from "./actions";

export function SignInForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" name="email">
        <input id="email" name="email" type="email" autoComplete="email" className={inputStyles} required />
      </Field>
      <Field label="Password" name="password">
        <input id="password" name="password" type="password" autoComplete="current-password" className={inputStyles} required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending="Signing in…">Sign in</SubmitButton>
    </KeepForm>
  );
}
