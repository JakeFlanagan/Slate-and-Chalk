"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/forms";
import { Notice } from "@/components/ui";
import { niceDate } from "@/lib/dates";
import type { UpdateCheck } from "@/official/updates";
import { checkGovUk } from "./actions";

const long = (d: string) => niceDate(d, { day: "numeric", month: "long", year: "numeric" });

export function CheckForChanges() {
  const [result, action] = useActionState<UpdateCheck | "offline" | "wait" | null>(async () => {
    try {
      return await checkGovUk();
    } catch {
      return "offline";
    }
  }, null);
  const offline = result === "offline" || (result && result !== "wait" && result.checked === 0);
  return (
    <form action={action} className="flex flex-col items-start gap-3">
      <SubmitButton pending="Checking…">Check gov.uk for changes</SubmitButton>
      <div role="status" className="flex w-full flex-col gap-3">
        {offline && <Notice>We couldn&apos;t reach GOV.UK just now. Nothing is wrong with your records. Check your internet connection and try again later.</Notice>}
        {result === "wait" && <Notice>You&apos;ve checked a lot just now. Try again in an hour.</Notice>}
        {result && result !== "offline" && result !== "wait" && result.checked > 0 && (
          <>
            {result.changed.length === 0 ? (
              <Notice tone="good">No changes on the {result.checked} GOV.UK pages we checked.</Notice>
            ) : (
              <>
                <Notice tone="warn">These pages have changed since the rules here were checked. Have a read, in case something affects you.</Notice>
                <ul className="flex flex-col gap-2 text-sm">
                  {result.changed.map((s) => (
                    <li key={s.id}>
                      <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold underline">
                        {s.title}
                      </a>{" "}
                      <span className="text-muted">changed {long(s.changedOn)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.failed > 0 && (
              <p className="text-sm text-muted">
                {result.failed} {result.failed === 1 ? "page" : "pages"} didn&apos;t answer. Try again later, or open the links yourself.
              </p>
            )}
          </>
        )}
      </div>
    </form>
  );
}
