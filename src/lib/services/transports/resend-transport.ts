import { Resend } from "resend";
import { NotificationTransport, NotificationTransportPayload } from "@/lib/services/notification";

export class ResendTransport implements NotificationTransport {
  private readonly client: Resend;
  private readonly from: string;

  constructor() {
    this.client = new Resend(process.env.RESEND_API_KEY);
    this.from = process.env.EMAIL_FROM ?? "LNKADEMY <onboarding@resend.dev>";
  }

  async send(payload: NotificationTransportPayload): Promise<void> {
    const result = await this.client.emails.send({
      from: this.from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
    });

    if (result.error) {
      throw new Error(`Resend error: ${result.error.name} — ${result.error.message}`);
    }
  }
}
