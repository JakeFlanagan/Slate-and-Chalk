import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { children, invitation, member, user } from "@/db/schema";
import { withHousehold } from "@/db/tenant";
import { ConfirmForm } from "@/components/confirm-form";
import { Badge, Button, Card, CardTitle, Notice, inputStyles } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { ROLES, canEdit, isOwner, roleName } from "@/lib/roles";
import { archiveChild, cancelInvite, changeRole, removePerson } from "./actions";
import { ChildForm, HouseholdForm, InviteForm } from "./forms";

export default async function SettingsPage() {
  const ctx = await requireHousehold();
  const editable = canEdit(ctx.role);
  const owner = isOwner(ctx.role);
  const kids = await withHousehold(ctx.householdId, (tx) => tx.select().from(children).orderBy(asc(children.createdAt)));
  const people = await db
    .select({ memberId: member.id, role: member.role, userId: user.id, name: user.name, email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, ctx.householdId));
  // Anyone with the link can join with that role, so only owners see it.
  const invites = owner
    ? await db
        .select()
        .from(invitation)
        .where(and(eq(invitation.organizationId, ctx.householdId), eq(invitation.status, "pending"), gt(invitation.expiresAt, new Date())))
    : [];
  const base = process.env.BETTER_AUTH_URL ?? "";

  return (
    <>
      {!editable && (
        <div className="mb-6">
          <Notice>You're a viewer in this household, so settings are read-only.</Notice>
        </div>
      )}
      <div className="flex flex-col gap-6">
        <Card>
          <CardTitle>Household</CardTitle>
          <HouseholdForm
            name={ctx.household.name}
            region={ctx.settings.region}
            localAuthority={ctx.settings.localAuthority}
            theme={ctx.settings.theme}
            colorMode={ctx.settings.colorMode}
            disabled={!editable}
          />
        </Card>

        <Card id="children" className="scroll-mt-6">
          <CardTitle>Children</CardTitle>
          <div className="flex flex-col gap-6">
            {kids.map((k) => (
              <div key={k.id} className="flex flex-col gap-3 border-b-2 border-dashed border-line pb-6">
                <div className="flex items-center gap-3">
                  <span className="h-4 w-4 rounded-full" style={{ background: k.colour }} aria-hidden="true" />
                  <p className="text-lg font-bold">{k.name}</p>
                  {k.archived && <Badge>Archived</Badge>}
                </div>
                <ChildForm child={k} defaultTheme={ctx.settings.theme} disabled={!editable} />
                {editable && (
                  <form action={archiveChild.bind(null, k.id, !k.archived)}>
                    <Button variant="ghost" type="submit" className="px-0 underline">
                      {k.archived ? `Bring ${k.name} back` : `Archive ${k.name}`}
                    </Button>
                    {!k.archived && <p className="text-sm text-muted">Archiving hides {k.name} from the app and keeps all their records. You can bring them back any time.</p>}
                  </form>
                )}
              </div>
            ))}
            {editable && (
              <div className="flex flex-col gap-3">
                <p className="text-lg font-bold">Add a child</p>
                <ChildForm defaultTheme={ctx.settings.theme} disabled={false} />
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardTitle>People</CardTitle>
          <ul className="mb-5 flex flex-col divide-y-2 divide-line">
            {people.map((p) => (
              <li key={p.memberId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold">
                    {p.name} {p.userId === ctx.user.id && <span className="text-muted">(you)</span>}
                  </p>
                  <p className="text-sm text-muted">{p.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  {owner && p.userId !== ctx.user.id ? (
                    <form action={changeRole.bind(null, p.memberId)} className="flex items-center gap-2">
                      <select key={p.role} name="role" defaultValue={p.role} aria-label={`${p.name}'s role`} className={`${inputStyles} py-1`}>
                        {Object.entries(ROLES).map(([id, r]) => (
                          <option key={id} value={id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                      <Button type="submit" variant="secondary" className="px-3">
                        Change
                      </Button>
                    </form>
                  ) : (
                    <Badge>{roleName(p.role)}</Badge>
                  )}
                  {owner && p.userId !== ctx.user.id && (
                    <ConfirmForm ask={`Remove ${p.name} from the household?`} action={removePerson.bind(null, p.memberId)}>
                      <Button variant="ghost" type="submit" className="text-bad underline">
                        Remove
                      </Button>
                    </ConfirmForm>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {invites.length > 0 && (
            <div className="mb-5 flex flex-col gap-3">
              <p className="font-bold">Waiting to join</p>
              {invites.map((i) => (
                <div key={i.id} className="flex flex-col gap-2 rounded-xl bg-surface-2 p-3">
                  <p>
                    {i.email} · {roleName(i.role ?? "member")} · expires {i.expiresAt.toLocaleDateString("en-GB")}
                  </p>
                  <p className="break-all font-mono text-sm">{`${base}/invite/${i.id}`}</p>
                  <form action={cancelInvite.bind(null, i.id)}>
                    <Button variant="ghost" type="submit" className="px-0 underline">
                      Cancel invitation
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          )}
          <ul className="mb-5 flex flex-col gap-1 text-sm text-muted">
            {Object.values(ROLES).map((r) => (
              <li key={r.name}>
                <strong>{r.name}:</strong> {r.blurb}
              </li>
            ))}
          </ul>
          {owner ? <InviteForm /> : <p className="text-muted">Only the household owner can invite people.</p>}
        </Card>
      </div>
    </>
  );
}
