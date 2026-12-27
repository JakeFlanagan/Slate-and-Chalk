"use client";

import { useActionState } from "react";
import { AccountFields } from "@/components/account-fields";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { createAccountAndAccept } from "./actions";

export function InviteSignUpForm({ inviteId, email }: { inviteId: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createAccountAndAccept.bind(null, inviteId), {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <AccountFields errors={state.errors} email={email} />
      <FormMessage state={state} />
      <SubmitButton pending="Joining…">Create account and join</SubmitButton>
    </KeepForm>
  );
}
