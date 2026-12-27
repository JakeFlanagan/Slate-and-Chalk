import Link from "next/link";
import { Card, CardTitle, NoChild, Notice, cx, linkStyles } from "@/components/ui";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { todayIn } from "@/lib/dates";
import { canEdit } from "@/lib/roles";
import { activeKids } from "@/plan/kids";
import { ImportForm } from "../../teach/client";

export default async function ImportPage() {
  const ctx = await requireHousehold();
  if (!canEdit(ctx.role)) return <Notice>Viewers can&apos;t import lessons.</Notice>;
  const kids = await withHousehold(ctx.householdId, (tx) => activeKids(tx));
  if (kids.length === 0) return <NoChild />;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Card>
        <CardTitle>Load a year, a unit or a day</CardTitle>
        <ImportForm
          kids={kids.map((k) => ({ id: k.id, name: k.name }))}
          today={todayIn(ctx.settings.timezone)}
          dateLabel="Start from"
          dateHint="Units start here unless the file says otherwise. A day pack goes on this date."
          showScreen={false}
        />
      </Card>
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-2 text-sm">
          <h2 className="text-base font-bold">Starting from scratch?</h2>
          <p>Ready-made plans have a whole year of lessons already written.</p>
          <Link href="/app/plan/ready" className={cx(linkStyles, "self-start")}>
            See the ready-made plans
          </Link>
          <p>A planning pack has your dates, the curriculum, examples and a workbook with a row ready for every lesson.</p>
          <Link href="/app/plan/pack" className={cx(linkStyles, "self-start")}>
            Make a planning pack
          </Link>
        </Card>
        <Card className="flex flex-col gap-2 text-sm">
          <h2 className="text-base font-bold">From a spreadsheet</h2>
          <p>One row per lesson, in teaching order. A unit is a run of lessons on one topic, so give those rows the same unit name.</p>
          <p>
            Columns: <strong>unit</strong>, <strong>subject</strong>, <strong>title</strong>, and any of aim, needs, warm_up, instructions, minutes, starts_on.
          </p>
          <p>Each lesson gets one activity holding its instructions. Open the lesson later to add more.</p>
          <a href="/templates/lessons-template.csv" download className={cx(linkStyles, "self-start")}>
            Download the template
          </a>
        </Card>
        <Card className="flex flex-col gap-2 text-sm">
          <h2 className="text-base font-bold">From a pack file</h2>
          <p>
            <strong>Year packs</strong> can carry the term dates, a timetable and every unit for the year, each with its start date or term. Load one and the
            whole year is planned.
          </p>
          <p>
            <strong>Unit packs</strong> hold one unit. <strong>Day packs</strong> go on one date.
          </p>
        </Card>
      </div>
    </div>
  );
}
