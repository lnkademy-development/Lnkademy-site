export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Email and the public base URL are checked before anything else: without
    // them nobody can verify an account or reset a password, and the failure is
    // invisible at runtime (the site looks up while signup dead-ends).
    try {
      const { assertProductionConfig } = await import("@/lib/services/email-config");
      assertProductionConfig();
    } catch (error) {
      if (process.env.NODE_ENV === "production") throw error;
      console.warn("[boot] email/base-url check:", error instanceof Error ? error.message : error);
    }

    // Fail loudly at boot rather than at the first sign-in: without Redis the
    // rate limiter cannot answer, and every login and enrollment is refused.
    const { checkRateLimit } = await import("@/lib/rate-limit");
    try {
      await checkRateLimit("boot:healthcheck", { points: 1000, duration: 60 });
    } catch (error) {
      console.error(
        "[boot] RATE LIMIT STORE UNAVAILABLE — sign-in, enrollment and every rate-limited action will fail until Redis is reachable.",
        error instanceof Error ? error.message : error
      );
    }
    // Start the recommendation worker on server boot
    await import("@/lib/jobs/recommendations");
    // Start the advertising workers (email-blast dispatch + periodic expiry)
    await import("@/lib/jobs/advertising-blast");
    await import("@/lib/jobs/advertising-expiry");
    // Start the email campaign worker (Prompt 11 broadcasts)
    await import("@/lib/jobs/email-campaigns");
    // Start the study-reminder worker (Prompt 13 scheduled study nudges)
    await import("@/lib/jobs/study-reminders");

    // Notification transport is auto-resolved by getNotificationTransport()
    // in src/lib/services/notification.ts based on RESEND_API_KEY presence.
    // No explicit wiring needed here.
  }
}
