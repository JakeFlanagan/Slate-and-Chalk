import { betterAuth, APIError } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { and, count, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { mailOn, overHttps } from "./env";
import { sendMail } from "./mail";

export const auth = betterAuth({
  appName: "Slate & Chalk",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 200,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      if (mailOn())
        void sendMail({
          to: user.email,
          subject: "Reset your password",
          lines: ["Someone asked to reset the password for this address on Slate & Chalk.", "The link works once, for an hour. If it wasn't you, ignore this email and nothing changes."],
          button: { label: "Choose a new password", url },
        });
      // No email set up: whoever runs the server can pass the link on.
      else console.info(`[auth] password reset for ${user.email}: ${url}`);
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  advanced: {
    useSecureCookies: overHttps(),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          // After the first account, only invited people can sign up.
          const [{ n }] = await db.select({ n: count() }).from(schema.user);
          if (n === 0) return { data: user };
          const invited = await db
            .select({ id: schema.invitation.id })
            .from(schema.invitation)
            .where(and(eq(schema.invitation.email, user.email.toLowerCase()), eq(schema.invitation.status, "pending"), gt(schema.invitation.expiresAt, new Date())))
            .limit(1);
          if (invited.length === 0) {
            throw new APIError("FORBIDDEN", { message: "Sign-up is closed. Ask the household owner for an invitation." });
          }
          return { data: user };
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const m = await db
            .select({ organizationId: schema.member.organizationId })
            .from(schema.member)
            .where(eq(schema.member.userId, session.userId))
            .orderBy(schema.member.createdAt)
            .limit(1);
          return { data: { ...session, activeOrganizationId: m[0]?.organizationId ?? null } };
        },
      },
    },
  },
  plugins: [
    organization({
      allowUserToCreateOrganization: false,
      creatorRole: "owner",
      invitationExpiresIn: 60 * 60 * 24 * 7,
    }),
    nextCookies(),
  ],
});
