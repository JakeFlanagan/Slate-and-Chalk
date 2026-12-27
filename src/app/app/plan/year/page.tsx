import { ConfirmForm } from "@/components/confirm-form";
import { Button, Card, CardTitle, Notice } from "@/components/ui";
import { withHousehold } from "@/db/tenant";
import { requireHousehold } from "@/lib/context";
import { niceDate, todayIn } from "@/lib/dates";
import { regionName } from "@/lib/regions";
import { canEdit } from "@/lib/roles";
import { loadYears } from "@/plan/planner";
import { addTypicalYear, deleteYear } from "../actions";
import { YearForm } from "./year-form";

export default async function YearPage() {
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const years = await withHousehold(ctx.householdId, (tx) => loadYears(tx));
  const today = todayIn(ctx.settings.timezone);
  const thisStart = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
  const offers = [thisStart, thisStart + 1].filter((y) => !years.some((x) => x.label === `${y}-${String(y + 1).slice(2)}`));
  const fmt = (d: string) => niceDate(d, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-3xl text-muted">
        Terms and holidays decide which days lessons can go on. Home educators don&apos;t have to follow school terms; many keep them so holidays line up
        with friends at school. Days outside every term count as holidays.
      </p>
      {editable && offers.length > 0 && (
        <Card className="flex flex-col gap-3">
          <CardTitle className="mb-0">Add a school year</CardTitle>
          <p className="text-sm text-muted">
            Starts from typical English term dates{ctx.settings.region !== "england" ? ` (you're set to ${regionName(ctx.settings.region)}, so check them carefully)` : ""}. Councils
            differ by a few days, so check yours and change the dates once it&apos;s added.
          </p>
          <div className="flex flex-wrap gap-3">
            {offers.map((y) => (
              <form key={y} action={addTypicalYear.bind(null, y)}>
                <Button type="submit" variant={y === thisStart ? "primary" : "secondary"}>
                  Add {y}-{String(y + 1).slice(2)}
                </Button>
              </form>
            ))}
          </div>
        </Card>
      )}
      {years.length === 0 && <Notice>No school year yet. That&apos;s fine if you teach all year round. Until you add one, any day on your timetable can have lessons.</Notice>}
      {years.map((y) => (
        <Card key={y.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <CardTitle className="mb-0">{y.label}</CardTitle>
            <span className="text-sm text-muted">
              {fmt(y.startsOn)} to {fmt(y.endsOn)}
            </span>
          </div>
          <YearForm
            yearId={y.id}
            label={y.label}
            startsOn={y.startsOn}
            endsOn={y.endsOn}
            terms={y.terms.map((t) => ({ id: t.id, name: t.name, kind: t.kind, startsOn: t.startsOn, endsOn: t.endsOn }))}
            disabled={!editable}
          />
          {editable && (
            <ConfirmForm ask="Delete this school year and its terms? Lessons already taught stay on the record." action={deleteYear.bind(null, y.id)} className="self-end">
              <Button variant="ghost" type="submit" className="text-bad underline">
                Delete this year
              </Button>
            </ConfirmForm>
          )}
        </Card>
      ))}
    </div>
  );
}
