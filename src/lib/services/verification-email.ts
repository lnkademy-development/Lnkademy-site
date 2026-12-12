import { getNotificationTransport } from "@/lib/services/notification";

export interface VerificationEmailUser {
  email: string;
  name?: string | null;
  emailVerified?: boolean | null;
}

/**
 * Decide whether a verification email should be delivered.
 *
 * A verified address never needs another link. An unverified address always
 * does — including when `signup_verification_enabled` is false:
 *
 * - Self-service sign-ups go through Better Auth's `user.create.before` hook,
 *   which marks them verified when the setting is off.
 * - Invited administrators are created directly with `emailVerified: false`,
 *   so they are the only unverified accounts left in that mode. Suppressing
 *   their email would lock them out permanently while `requireEmailVerification`
 *   is true.
 *
 * This does not bypass verification: the invited account still has to click a
 * real, tokenized verification link.
 */
export function shouldSendVerificationEmail(
  verificationEnabled: boolean,
  emailVerified: boolean
): boolean {
  if (emailVerified) return false;
  // Verification enabled: every unverified account needs a link.
  if (verificationEnabled) return true;
  // Verification disabled: regular sign-ups are already verified, so an
  // unverified account here is an explicit invitation and still needs a link.
  return true;
}

/**
 * Deliver the standard Lnkademy verification email. Transport failures are
 * logged but never thrown, so an invitation is not rolled back because the
 * mail provider is temporarily unavailable.
 */
export async function deliverVerificationEmail({
  user,
  url,
}: {
  user: VerificationEmailUser;
  url: string;
}): Promise<void> {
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
    console.error(
      "[auth] Failed to send verification email:",
      e instanceof Error ? e.message : e
    );
  }
}
