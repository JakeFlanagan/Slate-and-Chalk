"use client";

import { useActionState } from "react";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { Field, inputStyles } from "@/components/ui";
import { changePassword, deleteMyAccount, saveName } from "./actions";

export function NameForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveName, {});
  return (
    <KeepForm action={action} pending={pending} className="flex max-w-lg flex-col gap-4">
      <Field label="Your name" name="name">
        <input id="name" name="name" defaultValue={name} maxLength={100} required autoComplete="name" className={inputStyles} />
      </Field>
      <p className="text-sm text-muted">You sign in with {email}.</p>
      <FormMessage state={state} />
      <SubmitButton>Save name</SubmitButton>
    </KeepForm>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePassword, {});
  return (
    <KeepForm action={action} pending={pending} clearOn={state} className="flex max-w-lg flex-col gap-4">
      <Field label="Current password" name="currentPassword">
        <input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required className={inputStyles} />
      </Field>
      <Field label="New password" name="newPassword" hint="At least 10 characters.">
        <input id="newPassword" name="newPassword" type="password" autoComplete="new-password" minLength={10} required className={inputStyles} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Change password</SubmitButton>
    </KeepForm>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteMyAccount, {});
  return (
    <KeepForm action={action} pending={pending} onSubmit={(e) => !confirm("Delete your account? This can't be undone.") && e.preventDefault()} className="flex max-w-lg flex-col gap-4">
      <Field label="Your password" name="deletePassword">
        <input id="deletePassword" name="password" type="password" autoComplete="current-password" required className={inputStyles} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton variant="danger" pending="Deleting…">
        Delete my account
      </SubmitButton>
    </KeepForm>
  );
}
