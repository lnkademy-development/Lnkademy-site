import {
  assertProductionEnv,
  isProductionBuildPhase,
  shouldRunBackgroundWorkers,
} from "@/lib/env";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail closed at boot when a production secret/config value is missing.
    // `next build` also runs with NODE_ENV=production but has no runtime
    // secrets, so validation is skipped for that phase only.
    if (!isProductionBuildPhase()) {
      assertProductionEnv();
    }

    // Background workers mutate shared state (queues, scheduled emails,
    // certificate issuance) and must not run on every web replica. They are
    // opt-in in production and enabled by default in development.
    if (!shouldRunBackgroundWorkers()) return;

    // Start the recommendation worker on server boot
    await import("@/lib/jobs/recommendations");
    // Start the advertising workers (email-blast dispatch + periodic expiry)
    await import("@/lib/jobs/advertising-blast");
    await import("@/lib/jobs/advertising-expiry");
    // Start the email campaign worker (Prompt 11 broadcasts)
    await import("@/lib/jobs/email-campaigns");
    // Start the study-reminder worker (Prompt 13 scheduled study nudges)
    await import("@/lib/jobs/study-reminders");
    // Start the durable diploma-certificate issuance worker
    await import("@/lib/jobs/diploma-certificate-issuance");

    // Notification transport is auto-resolved by getNotificationTransport()
    // in src/lib/services/notification.ts based on RESEND_API_KEY presence.
    // No explicit wiring needed here.
  }
}
