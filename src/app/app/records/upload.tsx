"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, inputStyles } from "@/components/ui";

const noop = () => () => {};

export function EvidenceUpload({ childId, today, subjects }: { childId: string; today: string; subjects: { id: string; name: string }[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  // False until the page is interactive, so an early tap can't fall back to a plain form submit.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/evidence", { method: "POST", body: new FormData(e.currentTarget) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: body.error ?? "That didn't upload." });
      else {
        setMsg({ ok: true, text: body.ids.length === 1 ? "Added." : `Added ${body.ids.length} files.` });
        formRef.current?.reset();
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "That didn't upload. Check the Wi-Fi and try again." });
    }
    setBusy(false);
  }

  return (
    <form ref={formRef} onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <input type="hidden" name="childId" value={childId} />
      <Field label="Photos or PDF" name="ev-file">
        <input id="ev-file" name="file" type="file" accept="image/*,application/pdf" multiple required className={inputStyles} />
      </Field>
      <Field label="What it is" name="ev-caption" hint="A few words, like: lizard story painting">
        <input id="ev-caption" name="caption" maxLength={200} className={inputStyles} />
      </Field>
      <Field label="Subject" name="ev-subject">
        <select id="ev-subject" name="subject" className={inputStyles} defaultValue="">
          <option value="">No subject</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date" name="ev-date">
        <input id="ev-date" name="takenOn" type="date" defaultValue={today} required className={inputStyles} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={busy || !ready}>
          {busy ? "Uploading…" : "Add evidence"}
        </Button>
        {msg && <Notice tone={msg.ok ? "good" : "bad"}>{msg.text}</Notice>}
      </div>
    </form>
  );
}
