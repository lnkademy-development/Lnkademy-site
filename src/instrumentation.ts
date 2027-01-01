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
    // Background workers are opt-in per process. The web app serves pages; the
    // queue belongs to the standalone worker service (`npm run worker`), so two
    // web instances never carry (or duplicate) queue work. Set
    // WORKERS_ENABLED=true to run the workers inside this process instead.
    const { startWorkers, workersEnabled } = await import("@/lib/jobs");
    if (workersEnabled()) {
      startWorkers();
    } else {
      console.log(
        "[workers] not started in this process (web); run the worker service with `npm run worker`"
      );
    }

    // Notification transport is auto-resolved by getNotificationTransport()
    // in src/lib/services/notification.ts based on RESEND_API_KEY presence.
    // No explicit wiring needed here.
  }
}
