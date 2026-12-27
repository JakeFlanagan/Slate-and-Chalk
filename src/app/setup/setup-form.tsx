"use client";

import { useActionState } from "react";
import { AccountFields } from "@/components/account-fields";
import { HouseholdFields } from "@/components/household-fields";
import { FormMessage, KeepForm, SubmitButton, type FormState } from "@/components/forms";
import { setupAction } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setupAction, {});
  return (
    <KeepForm action={action} pending={pending} className="flex flex-col gap-5">
      <h2 className="text-xl font-bold">You</h2>
      <AccountFields errors={state.errors} />
      <h2 className="mt-2 text-xl font-bold">Your household</h2>
      <HouseholdFields errors={state.errors} />
      <FormMessage state={state} />
      <SubmitButton pending="Setting up…">Set up Slate &amp; Chalk</SubmitButton>
    </KeepForm>
  );
}
