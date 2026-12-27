"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, Field, Notice } from "./ui";

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const Pending = createContext(false);
const Errors = createContext<Record<string, string>>({});

export function SubmitButton({ children, pending, variant }: { children: React.ReactNode; pending?: string; variant?: "primary" | "secondary" | "danger" }) {
  const status = useFormStatus();
  const busy = useContext(Pending) || status.pending;
  return (
    <Button type="submit" variant={variant} disabled={busy} className="self-start">
      {busy ? (pending ?? "Saving…") : children}
    </Button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state.message) return null;
  return (
    <div role={state.ok ? "status" : "alert"}>
      <Notice tone={state.ok ? "good" : "bad"}>{state.message}</Notice>
    </div>
  );
}

// React empties a form after its action runs, even when the answer was "fix this field".
// Sending it by hand keeps what was typed.
export function KeepForm({
  action,
  pending,
  clearOn,
  onSubmit,
  children,
  ...props
}: Omit<ComponentProps<"form">, "action"> & { action: (fd: FormData) => void; pending: boolean; clearOn?: { ok?: boolean } }) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (clearOn?.ok) ref.current?.reset();
  }, [clearOn]);
  return (
    <form
      {...props}
      ref={ref}
      action={action}
      onSubmit={(e) => {
        onSubmit?.(e);
        if (e.defaultPrevented) return;
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <Pending value={pending}>{children}</Pending>
    </form>
  );
}

export function ActionForm({
  action,
  submit,
  pending: pendingText,
  className,
  keep,
  children,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  submit: string;
  pending?: string;
  className?: string;
  keep?: boolean;
  children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <KeepForm action={dispatch} pending={pending} clearOn={keep ? undefined : state} className="flex flex-col gap-4">
      <Errors value={state.errors ?? {}}>
        <div className={className}>{children}</div>
      </Errors>
      <FormMessage state={state} />
      <SubmitButton pending={pendingText}>{submit}</SubmitButton>
    </KeepForm>
  );
}

export function FormField({ field, ...props }: ComponentProps<typeof Field> & { field: string }) {
  return <Field {...props} error={useContext(Errors)[field]} />;
}
