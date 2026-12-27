import Link from "next/link";
import { cx } from "@/components/ui";
import type { Watch } from "./watch";

const MARK = { bad: "Overdue", warn: "Soon", neutral: "Note", good: "Good" } as const;
const TONE = { bad: "bg-bad-soft text-bad", warn: "bg-warn-soft text-warn", neutral: "bg-surface-2 text-ink", good: "bg-good-soft text-good" } as const;

export function WatchList({ items, limit }: { items: Watch[]; limit?: number }) {
  const shown = limit ? items.slice(0, limit) : items;
  if (!shown.length) return <p className="text-muted">Nothing to keep an eye on.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {shown.map((w, i) => (
        <li key={i} className="flex items-center gap-2.5 text-sm">
          <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-xs font-bold", TONE[w.tone])}>{MARK[w.tone]}</span>
          {w.href ? (
            <Link href={w.href} className="flex min-h-11 items-center py-1.5 underline decoration-line underline-offset-2 hover:decoration-ink">
              {w.text}
            </Link>
          ) : (
            <span>{w.text}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
