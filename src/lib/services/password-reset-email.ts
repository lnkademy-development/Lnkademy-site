import { getNotificationTransport } from "@/lib/services/notification";

export const PASSWORD_RESET_TOKEN_TTL_MINUTES = 30;

const PASSWORD_RESET_SUBJECT = "Reset your Lnkademy password";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAppBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL;
  return (configured ?? "http://localhost:3000").replace(/\/+$/, "");
}

/**
 * Build the link the user clicks. The token is intentionally placed in the
 * query string (not a path segment) so it is not captured by reverse-proxy
 * access logs that record pathnames, and it is never logged by this module.
 */
export function buildPasswordResetUrl(token: string): string {
  return `${getAppBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
}

export interface PasswordResetEmailUser {
  email: string;
  name?: string | null;
}

/**
 * Deliver the password reset email through the configured notification
 * transport. Failures are logged without the token and swallowed: the reset
 * request endpoint must return the same response whether or not the account
 * exists, and a mail outage must not turn an existing account into a 500 while
 * an unknown account still gets 200 (that would be an enumeration oracle).
 */
export async function deliverPasswordResetEmail({
  user,
  token,
}: {
  user: PasswordResetEmailUser;
  token: string;
}): Promise<void> {
  const url = buildPasswordResetUrl(token);
  const name = escapeHtml(user.name || "there");
  const safeUrl = escapeHtml(url);

  try {
    const transport = getNotificationTransport();
    await transport.send({
      to: user.email,
      subject: PASSWORD_RESET_SUBJECT,
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
        <h2 style="color:#111;">Reset your password</h2>
        <p style="color:#4b5563;font-size:15px;line-height:1.7;">
          Hi ${name}, we received a request to reset the password for your Lnkademy account.
          Click the button below to choose a new password.
        </p>
        <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;margin:16px 0;">
          Reset password
        </a>
        <p style="color:#9ca3af;font-size:12px;line-height:1.6;">
          This link expires in ${PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes and can be used only once.
          If you did not request a password reset, you can safely ignore this email.
        </p>
        <p style="color:#9ca3af;font-size:12px;line-height:1.6;">
          If the button doesn't work, copy and paste this link into your browser:<br/>
          <a href="${safeUrl}" style="color:#2563eb;word-break:break-all;">${safeUrl}</a>
        </p>
      </div>`,
    });
  } catch (e) {
    // Log only the error class. Transport errors can embed the request URL
    // (and therefore the token), and this module must never write a token to
    // application logs.
    console.error(
      "[auth] Failed to send password reset email:",
      e instanceof Error ? e.name : "unknown error"
    );
  }
}
