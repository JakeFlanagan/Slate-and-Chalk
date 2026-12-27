import Link from "next/link";
import { AuthFrame } from "@/components/auth-frame";
import { Button } from "@/components/ui";
import { getSession } from "@/lib/context";
import { findInvitation } from "@/lib/invitations";
import { roleName } from "@/lib/roles";
import { signOutAction } from "../../sign-in/actions";
import { acceptAsSignedIn } from "./actions";
import { InviteSignUpForm } from "./invite-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invitation" };

export default async function InvitePage(props: PageProps<"/invite/[id]">) {
  const { id } = await props.params;
  const found = await findInvitation(id);
  if (found.state !== "ok") {
    const why = { missing: "This invitation link isn't valid.", used: "This invitation has already been used.", expired: "This invitation has expired." }[found.state];
    return (
      <AuthFrame title="Invitation">
        <p>{why} Ask the household owner for a new link.</p>
      </AuthFrame>
    );
  }
  const inv = found.invite;
  const session = await getSession();
  return (
    <AuthFrame
      title={`Join ${inv.householdName}`}
      intro={
        <p>
          You've been invited as <strong>{roleName(inv.role ?? "member")}</strong>.
        </p>
      }
    >
      {session ? (
        session.user.email.toLowerCase() === inv.email.toLowerCase() ? (
          <form action={acceptAsSignedIn.bind(null, id)} className="flex flex-col gap-4">
            <p>Signed in as {session.user.email}.</p>
            <Button type="submit">Join household</Button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <p>
              This invitation is for {inv.email}, but you're signed in as {session.user.email}.
            </p>
            <form action={signOutAction}>
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-5">
          <InviteSignUpForm inviteId={id} email={inv.email} />
          <p className="text-sm text-muted">
            Already have an account?{" "}
            <Link className="font-semibold text-ink underline" href={`/sign-in?next=/invite/${id}`}>
              Sign in
            </Link>
          </p>
        </div>
      )}
    </AuthFrame>
  );
}
