import { Card, CardTitle, Notice, buttonStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { isOwner } from "@/lib/roles";
import { DeleteHouseholdForm } from "./form";

export const metadata = { title: "Export and delete" };

export default async function DeletePage() {
  const ctx = await requireHousehold();
  if (!isOwner(ctx.role)) return <Notice>Only the household owner can export or delete everything.</Notice>;
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardTitle>Take a copy of everything</CardTitle>
        <p className="mb-4 max-w-2xl text-muted">
          One zip file with every record in this household, and every photo and drawing. The records are in a plain format (JSON) that other software can read. For something to print or send, use Records → Reports.
        </p>
        <a href="/api/export/all" download className={buttonStyles.primary}>
          Download everything
        </a>
      </Card>
      <Card>
        <CardTitle>Delete this household</CardTitle>
        <p className="mb-4 max-w-2xl text-muted">
          Deletes every child, lesson, record, photo and letter in {ctx.household.name}, for everyone in it. It can&apos;t be undone, so take a copy first. Everyone&apos;s sign-in goes too, and the app goes back to first-time setup. If you&apos;re dealing with the council, keep your records for as long as you might need them.
        </p>
        <DeleteHouseholdForm name={ctx.household.name} />
      </Card>
    </div>
  );
}
