export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
