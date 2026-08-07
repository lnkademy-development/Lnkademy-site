import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  verifyPartnerDeepLinkToken,
  hashPartnerDeepLinkToken,
} from "@/lib/services/deep-link";
import { createAuditLog } from "@/lib/services/audit";

/**
 * Public partner hand-off endpoint. The URL only ever carries an opaque HMAC
 * token; every real detail (instructor, service, partner) is resolved
 * server-side here and never echoed back from request params.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!token || token.length > 512) {
    return new NextResponse("Not found", { status: 404 });
  }

  const verified = verifyPartnerDeepLinkToken(token);
  if (!verified.ok) {
    return new NextResponse("Link is invalid or has expired", { status: 404 });
  }

  const tokenHash = hashPartnerDeepLinkToken(token);
  const request = await db.serviceRequest.findFirst({
    where: { id: verified.requestId },
    select: {
      id: true,
      status: true,
      integrationMode: true,
      handoffStatus: true,
      deepLinkTokenHash: true,
      deepLinkExpiresAt: true,
      message: true,
      createdAt: true,
      userId: true,
      serviceType: { select: { name: true } },
      partner: { select: { name: true } },
      user: { select: { name: true, email: true } },
    },
  });

  // One-token-per-request binding: the presented token must match the hash the
  // platform minted for this request, and the link must not be past expiry.
  if (!request || request.deepLinkTokenHash !== tokenHash) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (request.deepLinkExpiresAt && request.deepLinkExpiresAt < new Date()) {
    return new NextResponse("Link has expired", { status: 404 });
  }

  // First successful open of a DEEP_LINK hand-off marks the request as handed
  // off (the link is the delivery mechanism). Idempotent — repeat opens do not
  // regress status.
  if (request.integrationMode === "DEEP_LINK" && request.handoffStatus === "PENDING") {
    await db.serviceRequest.update({
      where: { id: request.id },
      data: {
        handoffStatus: "HANDED_OFF",
        handledAt: new Date(),
        integrationDetail: { deepLinkOpenedAt: new Date().toISOString() },
      },
    });
    await createAuditLog({
      actorUserId: request.userId,
      action: "hub.service.deepLink.opened",
      targetType: "ServiceRequest",
      targetId: request.id,
      details: { partnerId: null, openedAt: new Date().toISOString() },
    });
  }

  const escape = (value: string): string =>
    value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const reference = request.id.slice(0, 8).toUpperCase();
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Service Request — ${escape(request.partner.name)}</title>
<style>
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f4f6fb;color:#111827}
  .wrap{max-width:560px;margin:0 auto;padding:48px 20px}
  .card{background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:28px}
  .logo{display:inline-flex;align-items:center;gap:8px;font-weight:700;color:#1a3a8f;margin-bottom:24px}
  .badge{display:inline-block;background:#1a3a8f;color:#fff;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px}
  h1{font-size:20px;margin:12px 0 4px}
  .muted{color:#6b7280;font-size:14px;line-height:1.5}
  .row{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid #f3f4f6;font-size:14px}
  .row .k{color:#6b7280}
  .row .v{font-weight:600;text-align:right}
  .note{margin-top:20px;padding:14px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;font-size:14px;color:#134e4a}
  .foot{margin-top:24px;text-align:center;color:#9ca3af;font-size:12px}
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <span class="logo">◆ Lnkademy</span>
    <span class="badge">Request confirmed</span>
    <h1>${escape(request.partner.name)} — ${escape(request.serviceType.name)}</h1>
    <p class="muted">A learner from Lnkademy would like your help. The details below were shared by the learner through our Instructor Hub.</p>
    <div class="row"><span class="k">Reference</span><span class="v">${escape(reference)}</span></div>
    <div class="row"><span class="k">Service</span><span class="v">${escape(request.serviceType.name)}</span></div>
    <div class="row"><span class="k">Learner</span><span class="v">${escape(request.user.name ?? "Instructor")} &lt;${escape(request.user.email)}&gt;</span></div>
    <div class="row"><span class="k">Submitted</span><span class="v">${escape(request.createdAt.toISOString().slice(0, 10))}</span></div>
    ${
      request.message
        ? `<div class="note"><strong>Message from the learner:</strong><br />${escape(request.message)}</div>`
        : ""
    }
  </div>
  <p class="foot">Sent securely through Lnkademy · ${escape(new Date().toISOString().slice(0, 10))}</p>
</div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
