import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { storage } from "@/lib/storage";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { LOGO_IMAGE_EXTS, LOGO_MAX_BYTES, instructorLogoStorageKey } from "@/lib/certificates/logos";

export const runtime = "nodejs";
export const maxDuration = 60;

const LOGO_EXT = LOGO_IMAGE_EXTS as readonly string[];

/**
 * Instructor logo upload for certificates. The instructor owns the target
 * course/diploma (or is an admin). Uploads to
 * certificates/logos/instructors/<userId>/<scope>/<scopeId><ext> via the
 * storage abstraction; the returned `key` is persisted on the course/diploma
 * alongside the one-time `certificateIncludeInstructorLogo` preference.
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
    if (!can(user, "course.create")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const rate = await checkRateLimit(`certificateLogoInstructor:${user.id}`, RATE_LIMITS.ADMIN_ACTION);
    if (!rate.allowed) {
      return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    }

    const formData = await req.formData();
    const scope = formData.get("scope");
    const scopeId = formData.get("scopeId");
    const file = formData.get("file");

    if ((scope !== "course" && scope !== "diploma") || typeof scopeId !== "string" || !file || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    // Ownership check: instructor must own the course/diploma (admin bypass).
    const isAdmin = can(user, "admin.settings.edit");
    if (scope === "course") {
      const course = await db.course.findUnique({
        where: { id: scopeId },
        select: { instructorId: true },
      });
      if (!course) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
      if (course.instructorId !== user.id && !isAdmin) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
    } else {
      const diploma = await db.diploma.findUnique({
        where: { id: scopeId },
        select: { instructorId: true },
      });
      if (!diploma) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
      if (diploma.instructorId !== user.id && !isAdmin) {
        return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
      }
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

    const key = instructorLogoStorageKey(user.id, scope, scopeId, ext);
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "image/png");

    await createAuditLog({
      actorUserId: user.id,
      action: "certificate.logo.instructor.upload",
      targetType: scope === "course" ? "Course" : "Diploma",
      targetId: scopeId,
      details: { key, size: file.size },
    });

    return NextResponse.json({
      url: `/api/storage/signed?key=${encodeURIComponent(key)}`,
      key,
    });
  } catch (error) {
    console.error("[certificate-logo/instructor] failed:", error);
    return apiErrorResponse(error, "certificate-logo/instructor");
  }
}
