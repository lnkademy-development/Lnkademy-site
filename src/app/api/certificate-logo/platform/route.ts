import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { can, getUserWithRoles } from "@/lib/authorization";
import { storage } from "@/lib/storage";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  CERTIFICATE_LOGO_STORAGE_PREFIX,
  LOGO_IMAGE_EXTS,
  LOGO_MAX_BYTES,
  savePlatformLogoKey,
  clearPlatformLogo,
  getPlatformLogoKey,
} from "@/lib/certificates/logos";

export const runtime = "nodejs";
export const maxDuration = 60;

const LOGO_EXT = LOGO_IMAGE_EXTS as readonly string[];

/** Current LNKADEMY platform logo key (Super-Admin view). */
export async function GET() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const user = await getUserWithRoles(session.user.id);
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    if (!can(user, "featureflag.manage")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }
    const key = await getPlatformLogoKey();
    return NextResponse.json({
      key,
      url: key ? `/api/storage/signed?key=${encodeURIComponent(key)}` : null,
    });
  } catch (error) {
    return apiErrorResponse(error, "certificate-logo/platform GET");
  }
}

/**
 * Super-Admin upload for the LNKADEMY platform logo — the default/base
 * branding rendered on every certificate type (course/volunteer/hub/diploma).
 * The storage key is persisted as the `certificate_platform_logo` platform
 * setting and applied at issuance time via `resolvePlatformLogoDataUrl`.
 */
export async function POST(req: NextRequest) {
  try {
  if (declaredBodyTooLarge(req, LOGO_MAX_BYTES)) return payloadTooLarge(LOGO_MAX_BYTES);
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const user = await getUserWithRoles(session.user.id);
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    // Platform branding is Super-Admin-managed by design.
    if (!can(user, "featureflag.manage")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const rate = await checkRateLimit(`certificateLogoPlatform:${user.id}`, RATE_LIMITS.ADMIN_ACTION);
    if (!rate.allowed) {
      return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!LOGO_EXT.includes(ext)) {
      return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
    }
    if (file.size > LOGO_MAX_BYTES) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "EMPTY_FILE" }, { status: 400 });
    }

    const key = `${CERTIFICATE_LOGO_STORAGE_PREFIX}/lnkademy-platform${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "image/png");
    await savePlatformLogoKey(key, user.id);

    await createAuditLog({
      actorUserId: user.id,
      action: "certificate.logo.platform.upload",
      targetType: "PlatformSetting",
      targetId: "certificate_platform_logo",
      details: { key, size: file.size },
    });

    return NextResponse.json({
      url: `/api/storage/signed?key=${encodeURIComponent(key)}`,
      key,
    });
  } catch (error) {
    console.error("[certificate-logo/platform] failed:", error);
    return apiErrorResponse(error, "certificate-logo/platform");
  }
}

/** Super-Admin removal of the platform logo (keeps default no-logo design). */
export async function DELETE() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const user = await getUserWithRoles(session.user.id);
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    if (!can(user, "featureflag.manage")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    await clearPlatformLogo(user.id);

    await createAuditLog({
      actorUserId: user.id,
      action: "certificate.logo.platform.clear",
      targetType: "PlatformSetting",
      targetId: "certificate_platform_logo",
      details: {},
    });

    return NextResponse.json({ cleared: true });
  } catch (error) {
    console.error("[certificate-logo/platform] DELETE failed:", error);
    return apiErrorResponse(error, "certificate-logo/platform");
  }
}
