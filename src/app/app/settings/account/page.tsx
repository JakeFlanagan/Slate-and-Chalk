import { Button, Card, CardTitle } from "@/components/ui";
import { requireHousehold } from "@/lib/context";
import { isOwner } from "@/lib/roles";
import { leaveHousehold } from "./actions";
import { DeleteAccountForm, NameForm, PasswordForm } from "./forms";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const ctx = await requireHousehold();
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardTitle>You</CardTitle>
        <NameForm name={ctx.user.name} email={ctx.user.email} />
      </Card>
      <Card>
        <CardTitle>Password</CardTitle>
        <PasswordForm />
      </Card>
      {!isOwner(ctx.role) && (
        <Card>
          <CardTitle>Leave {ctx.household.name}</CardTitle>
          <p className="mb-4 max-w-2xl text-muted">You&apos;ll no longer see this household. Anything you added stays with it.</p>
          <form action={leaveHousehold}>
            <Button type="submit" variant="secondary">
              Leave household
            </Button>
          </form>
        </Card>
      )}
      <Card>
        <CardTitle>Delete your account</CardTitle>
        <p className="mb-4 max-w-2xl text-muted">Removes your sign-in for good. Households you belong to keep their records.</p>
        <DeleteAccountForm />
      </Card>
    </div>
  );
}
