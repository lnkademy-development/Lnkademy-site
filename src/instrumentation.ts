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
    // Wire the Resend provider for transactional + campaign email. `onboarding@resend.dev`
    // is a dev-only from address (rejects every non-owner recipient), so Resend is only
    // enabled once a real, non-dev EMAIL_FROM is configured; otherwise ConsoleLogTransport.
    const { ResendTransport } = await import("@/lib/services/transports/resend-transport");
    const { setNotificationTransport } = await import("@/lib/services/notification");
    const from = process.env.EMAIL_FROM ?? "";
    if (process.env.RESEND_API_KEY && from && !from.includes("onboarding@resend.dev")) {
      setNotificationTransport(new ResendTransport());
    }
  }
}
