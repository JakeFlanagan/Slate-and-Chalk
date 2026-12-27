"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cx } from "./ui";

// Keeps the current item in view in a row that scrolls sideways.
export function useShowCurrent(path: string) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const a = ref.current;
    const row = a?.closest<HTMLElement>("[data-scroll-row]");
    if (a && row) row.scrollLeft = a.offsetLeft - row.offsetLeft - (row.clientWidth - a.offsetWidth) / 2;
  }, [path]);
  return ref;
}

export const NAV = [
  { href: "/app", label: "Today" },
  { href: "/app/plan", label: "Plan" },
  { href: "/app/teach", label: "Teach" },
  { href: "/app/subjects", label: "Subjects" },
  { href: "/app/progress", label: "Progress" },
  { href: "/app/library", label: "Library" },
  { href: "/app/guide", label: "Guide" },
  { href: "/app/compliance", label: "Compliance" },
  { href: "/app/records", label: "Records" },
  { href: "/app/settings", label: "Settings" },
];

export function NavLinks({ orientation }: { orientation: "vertical" | "horizontal" }) {
  const path = usePathname();
  const current = useShowCurrent(path);
  return (
    <ul className={cx("flex gap-1", orientation === "vertical" ? "flex-col" : "flex-row")}>
      {NAV.map((n) => {
        const active = n.href === "/app" ? path === "/app" : path.startsWith(n.href);
        return (
          <li key={n.href}>
            <Link
              href={n.href}
              ref={active ? current : undefined}
              aria-current={active ? "page" : undefined}
              className={cx(
                "block whitespace-nowrap rounded-xl px-3.5 py-2.5 font-semibold leading-6",
                active ? "bg-nav-active text-nav-active-ink" : "text-nav-ink hover:bg-nav-active/15",
              )}
            >
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
