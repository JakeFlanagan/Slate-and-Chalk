"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SetupStep } from "@/plan/first-run";
import { buttonStyles } from "./ui";

export function SetupBar({ steps }: { steps: SetupStep[] }) {
  const path = usePathname();
  const next = steps.findIndex((s) => !s.done);
  if (path === "/app" || next < 0) return null;
  const step = steps[next];
  const here = path === step.href.split("#")[0];
  const finished = steps.slice(0, next).findLast((s) => path === s.href.split("#")[0]);
  return (
    <aside aria-label="Getting set up" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border-2 border-field bg-surface px-4 py-3 print:hidden">
      <p className="min-w-0 flex-1 basis-60">
        <span className="block text-sm text-muted">
          Getting set up: step {next + 1} of {steps.length}
        </span>
        <span className="font-semibold" role="status">
          {here ? step.label : finished ? `That's done. Next: ${step.label}` : `Next: ${step.label}`}
        </span>
        {here && <span className="block text-sm text-muted">{step.why}</span>}
      </p>
      {here ? (
        <Link href="/app" className={buttonStyles.ghost}>
          See all steps
        </Link>
      ) : (
        <Link href={step.href} className={finished ? buttonStyles.primary : buttonStyles.secondary}>
          {step.button}
        </Link>
      )}
    </aside>
  );
}
