import Link from "next/link";
import { desc } from "drizzle-orm";
import { letters } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { Badge, Button, Card, CardTitle, inlineInputStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { niceDate } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids } from "@/plan/kids";
import { letterTemplates, str } from "@/guide/content";
import { startLetter } from "../actions";

const short = (d: string) => niceDate(d, { day: "numeric", month: "short", year: "numeric" });

export default async function LettersPage() {
  const ctx = await requireHousehold();
  const { mine, kids } = await withHousehold(ctx.householdId, async (tx) => ({
    mine: await tx.select().from(letters).orderBy(desc(letters.updatedAt)),
    kids: await activeKids(tx),
  }));
  const templates = letterTemplates(ctx.settings.region);
  const edit = canEdit(ctx.role);
  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        Letters filled in from your details. Fill the highlighted gaps, then print, save as PDF or copy the text into an email. Keep a copy of everything you send.
        {!ctx.settings.localAuthority && (
          <>
            {" "}
            Add your council in{" "}
            <Link href="/app/settings" className="underline">
              Settings
            </Link>{" "}
            so it&apos;s filled in too.
          </>
        )}
      </p>
      {mine.length > 0 && (
        <Card>
          <CardTitle>Your letters</CardTitle>
          <ul className="flex flex-col divide-y divide-line">
            {mine.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <Link href={`/app/guide/letters/${l.id}`} className="font-semibold underline">
                  {l.title}
                </Link>
                {l.status === "sent" ? <Badge tone="good">Sent {l.sentOn ? short(l.sentOn) : ""}</Badge> : <Badge tone="warn">Draft</Badge>}
                <span className="text-xs text-muted">edited {short(l.updatedAt.toISOString().slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">Write a letter</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {templates.map((t) => (
            <li key={t.slug} className="card flex flex-col gap-2 p-5">
              <span className="font-bold">{str(t.meta.title)}</span>
              <span className="text-sm text-muted">{str(t.meta.summary)}</span>
              {edit && (
                <form action={startLetter} className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  <input type="hidden" name="slug" value={t.slug} />
                  {kids.length > 1 ? (
                    <select name="childId" aria-label="About which child" className={inlineInputStyles}>
                      {kids.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input type="hidden" name="childId" value={kids[0]?.id ?? ""} />
                  )}
                  <Button type="submit" variant="secondary" aria-label={`Write: ${str(t.meta.title)}`}>
                    Write this letter
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
