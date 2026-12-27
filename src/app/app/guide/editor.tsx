"use client";

import { useState } from "react";
import { markGaps, renderMarkdown } from "@/guide/markdown";
import { inputStyles, cx } from "@/components/ui";

export function MarkdownEditor({ name, initial, label }: { name: string; initial: string; label: string }) {
  const [text, setText] = useState(initial);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const gaps = (text.match(/\[[^\]\n]{1,80}\](?!\()/g) ?? []).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={`md-${name}`} className="font-semibold">
          {label}
        </label>
        <span className="ml-auto inline-flex overflow-hidden rounded-lg border-2 border-line lg:hidden" role="group" aria-label="View">
          {(["write", "preview"] as const).map((t) => (
            <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={cx("min-h-11 px-4 text-sm font-semibold", tab === t ? "bg-surface-2" : "text-muted")}>
              {t === "write" ? "Write" : "Preview"}
            </button>
          ))}
        </span>
      </div>
      <p className="text-sm text-muted">
        Start a line with ## for a heading or - for a list. Put ** either side of words to make them bold. {gaps > 0 ? `${gaps} gap${gaps === 1 ? "" : "s"} in [square brackets] still to fill.` : "No gaps left to fill."}
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea
          id={`md-${name}`}
          name={name}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={24}
          className={cx(inputStyles, "font-mono text-sm leading-relaxed", tab === "preview" && "hidden lg:block")}
        />
        <div
          aria-label="Preview"
          className={cx("prose-doc card overflow-auto p-5", tab === "write" && "hidden lg:block")}
          dangerouslySetInnerHTML={{ __html: markGaps(renderMarkdown(text)) }}
        />
      </div>
    </div>
  );
}
