"use client";

import { useState } from "react";

export function PairScreen() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name: name || "Screen" }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "That didn't work.");
    window.location.reload();
  };
  return (
    <main data-theme="chalkboard" className="flex min-h-screen items-center justify-center bg-board-frame p-4">
      <form onSubmit={submit} className="flex w-full max-w-lg flex-col gap-5 rounded-2xl bg-board p-8 text-board-ink">
        <p className="font-display text-5xl leading-none">Slate &amp; Chalk</p>
        <h1 className="text-2xl font-bold">Set up this screen</h1>
        <p className="opacity-85">
          This is a grown-up&apos;s job. On your own phone or laptop, open <strong>Teach</strong> and press <strong>Pair a screen</strong>. Then type the 6 numbers you see there into the box.
        </p>
        <label className="flex flex-col gap-2 font-semibold">
          Code
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="rounded-xl bg-paper px-4 py-3 text-center font-reading text-5xl tracking-[0.3em] text-ink"
          />
        </label>
        <label className="flex flex-col gap-2 font-semibold">
          Name this screen (optional)
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Robin's laptop" className="rounded-xl bg-paper px-4 py-3 text-ink" />
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-warn-soft px-4 py-2 font-semibold text-warn">
            {error}
          </p>
        )}
        <button disabled={busy || code.length !== 6} className="min-h-12 rounded-xl bg-highlight px-5 text-lg font-bold text-ink disabled:opacity-60">
          {busy ? "Pairing…" : "Pair this screen"}
        </button>
      </form>
    </main>
  );
}
