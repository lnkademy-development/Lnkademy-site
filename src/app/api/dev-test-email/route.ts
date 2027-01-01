import { NextResponse } from "next/server";
import { getNotificationTransport } from "@/lib/services/notification";
import { devApiDenied } from "@/lib/dev-only";

/**
 * Dev-only test endpoint — sends a real email through the active transport.
 * GET /api/dev-test-email?to=someone@example.com
 *
 * Only works when RESEND_API_KEY is set and NOTIFICATION_TRANSPORT is not "console".
 */
export async function GET(request: Request) {
  // Unreachable in production whatever the session; admin session required in dev.
  const denied = await devApiDenied();
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const to = searchParams.get("to") ?? "lnkademy.edu@gmail.com";

  try {
    const transport = getNotificationTransport();
    const transportName = transport.constructor.name;

    await transport.send({
      to,
      subject: "LNKADEMY — Dev Transport Test",
      html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
        <h2 style="color:#111;">LNKADEMY Email Transport Test</h2>
        <p style="color:#4b5563;font-size:15px;line-height:1.7;">
          This is a test email sent via <strong>${transportName}</strong>.
          If you received this, the notification transport is working correctly.
        </p>
        <p style="color:#9ca3af;font-size:12px;">Sent at ${new Date().toISOString()}</p>
      </div>`,
    });

    return NextResponse.json({ ok: true, transport: transportName, to });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
