"use server";

import { getNotificationTransport } from "@/lib/services/notification";
import { headers } from "next/headers";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { clientKeyFromHeaders } from "@/lib/api/client-key";

const SUPPORT_EMAIL = "lnkademy.edu@gmail.com";

export async function sendContactEmail(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ ok: true }> {
  const { name, email, subject, message } = input;

  if (!name.trim() || name.length > 200) {
    throw new Error("VALIDATION_FAILED: Name is required (max 200 chars)");
  }
  if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("VALIDATION_FAILED: Valid email is required");
  }
  if (!subject.trim() || subject.length > 300) {
    throw new Error("VALIDATION_FAILED: Subject is required (max 300 chars)");
  }
  if (!message.trim() || message.length > 5000) {
    throw new Error("VALIDATION_FAILED: Message is required (max 5000 chars)");
  }

  // Keyed on the client, not on the address in the body: a submitted field is
  // whatever the sender types, so keying on it resets the budget on every send.
  const client = clientKeyFromHeaders(await headers());
  const byClient = await checkRateLimit(`contact:${client}`, RATE_LIMITS.FORM_SUBMIT);
  if (!byClient.allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  // And a ceiling per address, so one inbox cannot be flooded from many clients.
  const byAddress = await checkRateLimit(`contact-address:${email.toLowerCase()}`, RATE_LIMITS.CONTACT_ADDRESS);
  if (!byAddress.allowed) throw new Error("RATE_LIMITED: Too many messages from this address. Please try again later.");

  const transport = getNotificationTransport();

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1a1a2e; border-bottom: 2px solid #6c5ce7; padding-bottom: 8px;">
        New Contact Form Submission
      </h2>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
        <tr>
          <td style="padding: 8px 12px; font-weight: bold; color: #555; width: 120px;">Name</td>
          <td style="padding: 8px 12px; color: #333;">${name}</td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: bold; color: #555;">Email</td>
          <td style="padding: 8px 12px; color: #333;"><a href="mailto:${email}">${email}</a></td>
        </tr>
        <tr>
          <td style="padding: 8px 12px; font-weight: bold; color: #555;">Subject</td>
          <td style="padding: 8px 12px; color: #333;">${subject}</td>
        </tr>
      </table>
      <div style="background: #f8f9fa; border-left: 4px solid #6c5ce7; padding: 16px; margin: 16px 0; border-radius: 4px;">
        <p style="margin: 0; color: #333; white-space: pre-wrap;">${message}</p>
      </div>
      <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
      <p style="font-size: 12px; color: #999; margin: 0;">
        Sent from LNKADEMY Contact Form &bull; ${new Date().toISOString()}
      </p>
    </div>
  `;

  await transport.send({
    to: SUPPORT_EMAIL,
    subject: `[LNKADEMY Contact] ${subject}`,
    html,
  });

  return { ok: true };
}
