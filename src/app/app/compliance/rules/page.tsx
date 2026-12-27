import Link from "next/link";
import { withHousehold } from "@/db/tenant";
import { KEY_STAGE_NAME, keyStageOf, yearOf } from "@/activities/requirements";
import { ChildPicker } from "@/components/tabs";
import { Badge, Card, CardTitle, NoChild, Notice } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { canEdit } from "@/lib/roles";
import { niceDate } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { requirementsFor } from "@/official";
import { govukSources } from "@/official/updates";
import type { OfficialRule, Source } from "@/official/types";
import { activeKids, pickChild } from "@/plan/kids";
import { CheckForChanges } from "./check";

const long = (d: string) => niceDate(d, { day: "numeric", month: "long", year: "numeric" });

function Rules({ rules, sources }: { rules: OfficialRule[]; sources: Source[] }) {
  const byId = new Map(sources.map((s) => [s.id, s]));
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rules.map((r) => {
        const s = byId.get(r.source);
        return (
          <li key={r.title} className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
            <h3 className="flex flex-wrap items-center gap-2 font-semibold">
              {r.title}
              {r.must && <Badge tone="warn">Required by law</Badge>}
            </h3>
            <p className="max-w-3xl">{r.text}</p>
            {s && (
              <p className="text-sm text-muted">
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                  {s.title}
                </a>{" "}
                ({s.publisher}), checked {long(s.checkedOn)}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default async function OfficialRules(props: PageProps<"/app/compliance/rules">) {
  const sp = await props.searchParams;
  const ctx = await requireHousehold();
  const region = ctx.settings.region;
  const kids = await withHousehold(ctx.householdId, activeKids);
  const child = pickChild(kids, sp.child);
  if (!child) return <NoChild />;

  const ks = keyStageOf(child, undefined, region);
  const { legal, stage, sources } = requirementsFor(region, ks, yearOf(child, region));
  const placed = child.schoolYear || child.dateOfBirth;

  return (
    <div className="flex flex-col gap-5">
      <ChildPicker kids={kids} current={child.id} base="/app/compliance/rules" />
      <p className="max-w-3xl text-muted">
        What the law in {regionName(region)} asks of you, and what schools cover at {child.name}&apos;s stage. Each entry links to the official page it comes from. This is plain
        information, not legal advice.
      </p>
      {!placed && (
        <Notice>
          We don&apos;t know {child.name}&apos;s age or school year, so this shows {KEY_STAGE_NAME[ks]}.{" "}
          <Link href="/app/settings" className="underline">
            Add it in Settings
          </Link>
          .
        </Notice>
      )}
      <Card>
        <CardTitle>The law in {regionName(region)}</CardTitle>
        <Rules rules={legal} sources={sources} />
      </Card>
      <Card>
        <CardTitle>
          What schools cover: {child.schoolYear || (region === "england" ? KEY_STAGE_NAME[ks] : `${child.name}'s stage`)}
        </CardTitle>
        <p className="mb-4 max-w-3xl text-sm text-muted">
          These rules are for schools. You don&apos;t have to follow any of them at home. They can help you see how {child.name} is getting on, or show the council what you cover.
        </p>
        <Rules rules={stage} sources={sources} />
      </Card>
      <Card>
        <CardTitle>Has anything changed?</CardTitle>
        {govukSources(region).length > 0 ? (
          <>
            <p className="mb-3 max-w-3xl text-sm text-muted">
              This asks GOV.UK when each of its pages above last changed. It sends nothing about you or your family. It can&apos;t check legislation.gov.uk or PDF files, so open those links yourself now and then.
            </p>
            {canEdit(ctx.role) && <CheckForChanges />}
          </>
        ) : (
          <p className="max-w-3xl text-sm text-muted">
            The official pages for {regionName(region)} can&apos;t be checked automatically. Open the links above now and then, such as at each half-term review.
          </p>
        )}
      </Card>
    </div>
  );
}
