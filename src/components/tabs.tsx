"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useShowCurrent } from "./nav";
import { cx } from "./ui";

export function Tabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const current = useShowCurrent(path);
  const child = useSearchParams().get("child");
  return (
    <nav aria-label="Sections" data-scroll-row className="mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b-2 border-line pt-1.5">
      {tabs.map((t) => {
        const other = tabs.slice(1).some((x) => path.startsWith(x.href));
        const active = t.href === tabs[0].href ? path === t.href || (!other && path.startsWith(`${t.href}/`)) : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            ref={active ? current : undefined}
            href={child ? `${t.href}?child=${child}` : t.href}
            aria-current={active ? "page" : undefined}
            className={cx("whitespace-nowrap border-b-4 px-4 py-2.5 font-semibold", active ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function ChildPicker({ kids, current, base }: { kids: { id: string; name: string; colour: string }[]; current: string; base: string }) {
  if (kids.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Child">
      {kids.map((k) => (
        <Link
          key={k.id}
          href={`${base}${base.includes("?") ? "&" : "?"}child=${k.id}`}
          aria-current={k.id === current ? "true" : undefined}
          className={cx("inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 font-semibold", k.id === current ? "border-ink bg-surface" : "border-field text-muted")}
        >
          <span className="h-3 w-3 rounded-full" style={{ background: k.colour }} />
          {k.name}
        </Link>
      ))}
    </div>
  );
}
