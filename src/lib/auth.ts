import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { getNotificationTransport } from "@/lib/services/notification";
import { getBooleanSetting } from "@/lib/services/settings";
import { checkRateLimit, RATE_LIMITS, RateLimitStoreUnavailableError } from "@/lib/rate-limit";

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
          html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
            <h2 style="color:#111;">Verify your email address</h2>
            <p style="color:#4b5563;font-size:15px;line-height:1.7;">
              Hi ${user.name || "there"}, click the button below to verify your email address and activate your Lnkademy account.
            </p>
            <a href="${url}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;margin:16px 0;">
              Verify email
            </a>
            <p style="color:#9ca3af;font-size:12px;line-height:1.6;">
              If the button doesn't work, copy and paste this link into your browser:<br/>
              <a href="${url}" style="color:#2563eb;word-break:break-all;">${url}</a>
            </p>
            <p style="color:#9ca3af;font-size:12px;">If you did not create an account, you can safely ignore this email.</p>
          </div>`,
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
