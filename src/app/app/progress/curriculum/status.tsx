"use client";

import { useState, useTransition } from "react";
import { cx } from "@/components/ui";
import { setObjectiveStatus } from "../actions";

const OPTIONS = [
  { id: "not_started", name: "Not yet" },
  { id: "taught", name: "Taught" },
  { id: "secure", name: "Secure" },
] as const;

export function StatusPicker(props: { childId: string; objectiveId: string; status: string; label: string; disabled: boolean }) {
  const [status, setStatus] = useState(props.status);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex shrink-0 flex-col gap-1 self-start sm:items-end sm:self-center">
      <span role="radiogroup" aria-label={`${props.label}: status`} className="inline-flex overflow-hidden rounded-lg border-2 border-field">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={status === o.id}
            disabled={props.disabled || pending}
            onClick={() => {
              const before = status;
              setStatus(o.id);
              start(async () => {
                const r = await setObjectiveStatus(props.childId, props.objectiveId, o.id);
                if (r.error) {
                  setStatus(before);
                  setError(r.error);
                }
              });
            }}
            className={cx(
              "min-h-11 px-3.5 text-sm font-semibold",
              status === o.id ? (o.id === "secure" ? "bg-good text-on-solid" : o.id === "taught" ? "bg-warn-soft text-warn" : "bg-surface-2") : "bg-surface text-muted",
            )}
          >
            {o.name}
          </button>
        ))}
      </span>
      {error && <span role="alert" className="text-sm text-bad">{error}</span>}
    </span>
  );
}
