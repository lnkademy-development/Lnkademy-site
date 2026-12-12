import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import {
  deliverVerificationEmail,
  shouldSendVerificationEmail,
} from "@/lib/services/verification-email";
import { deliverPasswordResetEmail } from "@/lib/services/password-reset-email";
import { getBooleanSetting } from "@/lib/services/settings";
import { provisionNewUser } from "@/lib/services/signup-provisioning";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    (request as Request & { ip?: string }).ip ??
    forwarded?.split(",")[0]?.trim() ??
    "unknown"
  );
}

async function enforceRateLimit(
  key: string,
  config: { points: number; duration: number },
  message: string
): Promise<void> {
  const { allowed } = await checkRateLimit(key, config);
  if (!allowed) {
    throw new APIError("TOO_MANY_REQUESTS", { message });
  }
}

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
        // When signup_verification_enabled is OFF, mark the user verified in
        // the create payload so the sign-up response is accurate. The after
        // hook's return value is ignored by Better Auth, so this must be a
        // before hook rather than a DB update after creation.
        before: async (user) => {
          try {
            const verificationEnabled = await getBooleanSetting("signup_verification_enabled", true);
            if (!verificationEnabled && !user.emailVerified) {
              return { data: { ...user, emailVerified: true } };
            }
          } catch {
            // Settings DB unavailable — keep requireEmailVerification default (true)
          }
          return { data: user };
        },
        // Provision baseline records from the Better Auth-generated user id.
        // This replaces the old client-supplied completeSignUp(userId) action.
        after: async (user) => {
          try {
            await provisionNewUser(user.id);
          } catch (error) {
            console.error("[auth] Failed to provision new user:", error);
          }
        },
      },
    },
  },
  rateLimit: {
    enabled: true,
    customRules: {
      "/sign-in/email": async (request, currentRule) => {
        await enforceRateLimit(
          `signin:${clientIp(request)}`,
          RATE_LIMITS.SIGN_IN,
          "RATE_LIMITED: Too many sign-in attempts. Please wait."
        );
        return currentRule;
      },
      "/request-password-reset": async (request, currentRule) => {
        await enforceRateLimit(
          `password-reset-request:${clientIp(request)}`,
          RATE_LIMITS.PASSWORD_RESET_REQUEST,
          "RATE_LIMITED: Too many password reset requests. Please wait."
        );
        return currentRule;
      },
      "/reset-password": async (request, currentRule) => {
        await enforceRateLimit(
          `password-reset-submit:${clientIp(request)}`,
          RATE_LIMITS.PASSWORD_RESET_SUBMIT,
          "RATE_LIMITED: Too many password reset attempts. Please wait."
        );
        return currentRule;
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    // The reset endpoint is wrapped by src/app/api/auth/reset-password/route.ts,
    // which rejects expired tokens before Better Auth consumes them. The TTL
    // below keeps the persisted token lifetime in sync with the email copy.
    resetPasswordTokenExpiresIn: 60 * 30,
    // A successful reset is an account-recovery event; invalidate every
    // existing session so a stolen cookie cannot survive the reset.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      await deliverPasswordResetEmail({ user, token });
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
      let verificationEnabled = true;
      try {
        verificationEnabled = await getBooleanSetting("signup_verification_enabled", true);
      } catch {
        // Settings DB unavailable — treat verification as required (safe default).
      }

      // Never skip an unverified account: when signup verification is disabled,
      // self-service signups are already verified by the user.create.before
      // hook, so only explicitly invited accounts remain unverified and must
      // still complete a real verification flow.
      if (!shouldSendVerificationEmail(verificationEnabled, Boolean(user.emailVerified))) {
        return;
      }

      await deliverVerificationEmail({ user, url });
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
