import { NextResponse } from "next/server";
import { DevAccessError, requireDevActionAccess } from "@/lib/dev-access";
import { getNotificationTransport } from "@/lib/services/notification";

/**
 * Dev-only test endpoint — sends a real email through the active transport.
 * GET /api/dev-test-email?to=someone@example.com
 *
 * Only works when RESEND_API_KEY is set and NOTIFICATION_TRANSPORT is not "console".
 */
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const to = searchParams.get("to") ?? "lnkademy.edu@gmail.com";

  try {
    await requireDevActionAccess("dev-test-email");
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
    if (e instanceof DevAccessError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
