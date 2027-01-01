import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { getNotificationTransport } from "@/lib/services/notification";
import { getBooleanSetting } from "@/lib/services/settings";
import { renderAuthEmail } from "@/lib/services/auth-emails";
import { checkRateLimit, RATE_LIMITS, RateLimitStoreUnavailableError } from "@/lib/rate-limit";
import { ensureAccountProvisioned } from "@/lib/services/account-provisioning";

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  databaseHooks: {
    session: {
      create: {
        // Block sign-in for banned and deleted accounts (moderation + account deletion).
        before: async (session) => {
          const user = await db.user.findUnique({
            where: { id: session.userId },
            select: { bannedAt: true, deletedAt: true, banReason: true },
          });
          if (!user || user.deletedAt) {
            throw new APIError("FORBIDDEN", { message: "ACCOUNT_DELETED" });
          }
          if (user.bannedAt) {
            throw new APIError("FORBIDDEN", {
              message: user.banReason
                ? `ACCOUNT_BANNED: ${user.banReason}`
                : "ACCOUNT_BANNED",
            });
          }
          return { data: session };
        },
      },
    },
    user: {
      create: {
        // When signup_verification_enabled is OFF, auto-verify new users
        // so they can sign in immediately without email verification.
        after: async (user) => {
          try {
            const verificationEnabled = await getBooleanSetting("signup_verification_enabled", true);
            if (!verificationEnabled && !user.emailVerified) {
              await db.user.update({
                where: { id: user.id },
                data: { emailVerified: true },
              });
            }
          } catch {
            // Settings DB unavailable — keep requireEmailVerification default (true)
          }

          // Provision the account here, on the server, for every sign-up path
          // (email and Google alike). Nothing about it depends on a user id the
          // client sends, and a failure must not fail the sign-up itself.
          try {
            await ensureAccountProvisioned(user.id);
          } catch (error) {
            console.error(
              "[auth] account provisioning failed for",
              user.id,
              error instanceof Error ? error.message : error,
            );
          }
        },
      },
    },
  },
  rateLimit: {
    enabled: true,
    customRules: {
      "/sign-in/email": async (request, currentRule) => {
        // (see below) the custom rule must not turn a Redis outage into
        // "too many sign-in attempts".
        const ip =
          (request as Request & { ip?: string }).ip ??
          request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        let allowed = true;
        try {
          ({ allowed } = await checkRateLimit(`signin:${ip}`, RATE_LIMITS.SIGN_IN));
        } catch (error) {
          if (error instanceof RateLimitStoreUnavailableError) {
            throw new APIError("SERVICE_UNAVAILABLE", {
              message:
                "SIGN_IN_UNAVAILABLE: Sign-in is temporarily unavailable. Please try again in a moment.",
            });
          }
          throw error;
        }
        if (!allowed) {
          throw new APIError("TOO_MANY_REQUESTS", {
            message: "RATE_LIMITED: Too many sign-in attempts. Please wait.",
          });
        }
        return currentRule;
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // The link is built by Better Auth from BETTER_AUTH_URL, so it points at the
    // public origin in production (asserted at boot in email-config.ts).
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      const transport = getNotificationTransport();
      await transport.send({
        to: user.email,
        subject: "Reset your Lnkademy password",
        html: renderAuthEmail({
          heading: "Reset your password",
          intro: `Hi ${user.name || "there"}, someone asked to reset the password for this account. The link below works for one hour.`,
          ctaLabel: "Choose a new password",
          url,
          footnote:
            "If this was not you, ignore this email: your password stays as it is and nothing changes.",
        }),
      });
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      mapProfileToUser: (profile) => {
        const base = profile.email.split("@")[0].replace(/[^a-z0-9]/gi, "").toLowerCase();
        const suffix = Math.floor(Math.random() * 9000) + 1000;
        return {
          username: `${base}${suffix}`,
          name: profile.name,
        };
      },
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      // Skip sending when signup_verification is disabled (user is auto-verified in the user.create.after hook)
      try {
        const verificationEnabled = await getBooleanSetting("signup_verification_enabled", true);
        if (!verificationEnabled) return;
      } catch {
        // Settings DB unavailable — send email as normal (safe default)
      }

      try {
        const transport = getNotificationTransport();
        await transport.send({
          to: user.email,
          subject: "Verify your Lnkademy email",
          html: renderAuthEmail({
            heading: "Verify your email address",
            intro: `Hi ${user.name || "there"}, confirm this address to activate your Lnkademy account.`,
            ctaLabel: "Verify email",
            url,
            footnote: "If you did not create an account, you can ignore this email.",
          }),
        });
      } catch (e) {
        console.error("[auth] Failed to send verification email:", e instanceof Error ? e.message : e);
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  plugins: [nextCookies()],
  user: {
    additionalFields: {
      username: {
        type: "string",
        unique: true,
        required: true,
      },
      avatarUrl: {
        type: "string",
        required: false,
      },
      locale: {
        type: "string",
        required: false,
        defaultValue: "en",
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
