import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed";
export const buttonStyles = {
  primary: `${buttonBase} bg-accent text-accent-ink hover:opacity-90`,
  secondary: `${buttonBase} border-2 border-accent bg-transparent text-ink hover:bg-surface-2`,
  ghost: `${buttonBase} bg-transparent text-ink hover:bg-surface-2`,
  danger: `${buttonBase} bg-bad text-on-solid hover:opacity-90`,
};

export const linkStyles = "inline-flex min-h-11 items-center font-semibold underline underline-offset-2";
export const chipStyles = (active: boolean) =>
  cx("inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold", active ? "border-ink bg-surface" : "border-field text-muted hover:text-ink");
export const iconButton = "inline-flex h-11 min-w-11 items-center justify-center rounded-lg border-2 border-field px-2 text-sm disabled:opacity-40";
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function Button({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof buttonStyles }) {
  return <button className={cx(buttonStyles[variant], className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cx("card p-5 sm:p-6", className)} {...props} />;
}

export function CardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx("mb-3 text-lg font-bold", className)}>{children}</h2>;
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-start gap-3">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="flex max-w-2xl flex-col gap-2 text-muted">{children}</div>
      {action && <div className="mt-1 flex flex-wrap gap-3">{action}</div>}
    </Card>
  );
}

export function NoChild() {
  return (
    <EmptyState
      title="Add your child first"
      action={
        <Link href="/app/settings#children" className={buttonStyles.primary}>
          Add a child
        </Link>
      }
    >
      <p>This page is about one child at a time. Tell the app who you&apos;re teaching and it will fill in from there.</p>
    </EmptyState>
  );
}

export function Initial({ name, colour }: { name: string; colour: string }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold text-[#1d1d1b]" style={{ background: colour }} aria-hidden="true">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-sm text-muted">{eyebrow}</p>}
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      </div>
      {children}
    </header>
  );
}

export const inputStyles =
  "w-full min-h-11 rounded-xl border-2 border-field bg-surface px-3 py-2 text-ink placeholder:text-muted focus:border-accent";

export const inlineInputStyles = inputStyles.replace("w-full ", "w-auto ");

export function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-muted">{hint}</p>}
      {error && (
        <p className="text-sm font-semibold text-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad"; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-2 text-ink",
    good: "bg-good-soft text-good",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
  };
  return <span className={cx("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", tones[tone])}>{children}</span>;
}

export function Notice({ tone = "neutral", children }: { tone?: "neutral" | "good" | "warn" | "bad"; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-2",
    good: "bg-good-soft text-good",
    warn: "bg-warn-soft text-warn",
    bad: "bg-bad-soft text-bad",
  };
  return <div className={cx("rounded-xl px-4 py-3 text-sm font-semibold", tones[tone])}>{children}</div>;
}
