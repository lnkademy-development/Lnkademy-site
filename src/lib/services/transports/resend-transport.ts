import { Resend } from "resend";
import type { NotificationTransport, NotificationTransportPayload } from "@/lib/services/notification";

// ─── Resend Email Transport ────────────────────────────
// Sends transactional emails via the Resend API.  The `from` address defaults
// to `Lnkademy <onboarding@resend.dev>` which works immediately without DNS
// verification — ideal for local dev and staging.  For production, set
// `EMAIL_FROM` to a verified custom domain sender (e.g. `Lnkademy <noreply@lnkademy.com>`).
//
// IMPORTANT: Custom domain verification requires adding DNS records (SPF, DKIM)
// in the Resend dashboard.  That is outside this task's scope and should be
// handled as a follow-up before going to production.

export class ResendTransport implements NotificationTransport {
  private readonly client: Resend;
  private readonly from: string;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("ResendTransport requires RESEND_API_KEY to be set");
    }
    this.client = new Resend(apiKey);
    // Fall back to the Resend dev sender which works without domain verification.
    this.from = process.env.EMAIL_FROM ?? "Lnkademy <onboarding@resend.dev>";
  }

  async send(payload: NotificationTransportPayload): Promise<void> {
    const result = await this.client.emails.send({
      from: this.from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });

    if (result.error) {
      throw new Error(
        `[ResendTransport] ${result.error.name}: ${result.error.message}`
      );
    }
  }
}
