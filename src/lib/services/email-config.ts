import { getNotificationTransport } from "@/lib/services/notification";

/**
 * Boot checks for the two things that silently break account email:
 *
 * 1. No real transport. Without RESEND_API_KEY and EMAIL_FROM, production falls
 *    back to logging emails, so every new student registers and can never
 *    verify, and a forgotten password can never be reset.
 * 2. A localhost base URL. Better Auth builds the verification and reset links
 *    from BETTER_AUTH_URL, so a localhost value bakes "http://localhost:3000"
 *    into real emails: the link opens the recipient's own machine and nothing
 *    happens. NEXT_PUBLIC_APP_URL is baked into signed storage links the same way.
 *
 * Both throw in production. In development they are silent: the console
 * transport and localhost are the correct setup there.
 */
export function assertEmailConfigured(): void {
  // resolveTransport() throws in production when the configuration is missing.
  getNotificationTransport();
}

const LOCAL_HOST = /(^|[/:.])(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])([:/]|$)/i;

export function assertPublicBaseUrl(): void {
  if (process.env.NODE_ENV !== "production") return;

  const urls: Array<[string, string | undefined]> = [
    ["BETTER_AUTH_URL", process.env.BETTER_AUTH_URL],
    ["NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL],
  ];

  for (const [name, value] of urls) {
    if (!value?.trim()) {
      throw new Error(
        `${name} is not set. Verification, password-reset and signed storage links would be built without a host.`,
      );
    }
    if (!value.startsWith("https://") || LOCAL_HOST.test(value)) {
      throw new Error(
        `${name} is "${value}". In production it must be the public https origin: a localhost value is baked into every verification and password-reset email.`,
      );
    }
  }
}

export function assertProductionConfig(): void {
  assertEmailConfigured();
  assertPublicBaseUrl();
}
