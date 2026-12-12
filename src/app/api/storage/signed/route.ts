import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getUserWithRoles, can } from "@/lib/authorization";
import { db } from "@/lib/db";
import { storage, validateSignedUrl } from "@/lib/storage";
import { isSafeDbId } from "@/lib/certificates/security";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
  ".7z": "application/x-7z-compressed",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
  ".ogv": "video/ogg",
  ".ai": "application/pdf",
  ".fig": "application/octet-stream",
  ".psd": "application/octet-stream",
};

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg"]);
const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov", ".m4v", ".ogv"]);
const PDF_EXTS = new Set([".pdf"]);
const INLINE_EXTS = new Set([...IMAGE_EXTS, ...VIDEO_EXTS, ...PDF_EXTS]);

function isSafeKey(key: string): boolean {
  if (!key) return false;
  if (key.length > 512) return false;
  if (key.startsWith("/") || key.startsWith("\\")) return false;
  if (key.includes("..") || key.includes("\0")) return false;
  return true;
}

/**
 * Extract the courseId from a course-files storage key.
 * Pattern: course-files/<courseId>/<purpose>/<filename>
 */
function extractCourseId(key: string): string | null {
  const match = key.match(/^course-files\/([^/]+)\//);
  return match?.[1] ?? null;
}

/** Does a stored file URL point at exactly this storage key? */
function urlReferencesKey(url: string | null | undefined, key: string): boolean {
  if (!url) return false;
  if (url === key) return true;
  try {
    const parsed = new URL(url, "https://placeholder.invalid");
    return parsed.searchParams.get("key") === key;
  } catch {
    return false;
  }
}

/**
 * A course file is publicly readable only when it is the exact asset attached
 * to a preview lesson of a PUBLISHED course. "The course has some preview
 * lesson" is NOT sufficient: that previously exposed every file of the course
 * (including paid attachments) to anonymous callers.
 */
async function isPreviewLessonAsset(
  courseId: string,
  key: string,
): Promise<boolean> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { status: true, deletedAt: true },
  });
  if (!course || course.deletedAt || course.status !== "PUBLISHED") return false;

  const previewLessons = await db.lesson.findMany({
    where: { isPreview: true, module: { courseId } },
    select: {
      videoUrl: true,
      attachments: { select: { fileUrl: true } },
    },
  });

  return previewLessons.some(
    (lesson) =>
      urlReferencesKey(lesson.videoUrl, key) ||
      lesson.attachments.some((attachment) =>
        urlReferencesKey(attachment.fileUrl, key),
      ),
  );
}

type StorageUser = Awaited<ReturnType<typeof getUserWithRoles>>;

/**
 * Stored certificate PDF keys are deterministic. Allow the certificate owner
 * and administrators only; there is no business rule granting instructors
 * access to another student's private certificate file.
 */
export async function authorizeCertificatePdfKey(
  key: string,
  userId: string,
  user: StorageUser,
): Promise<boolean | null> {
  const patterns: { prefix: string; regex: RegExp; find: (id: string) => Promise<{ userId: string } | null> }[] = [
    {
      prefix: "certificates/course/",
      regex: /^certificates\/course\/([^/]+)\.pdf$/,
      find: (id) =>
        db.certificate.findUnique({
          where: { id },
          select: { userId: true },
        }),
    },
    {
      prefix: "certificates/diploma/",
      regex: /^certificates\/diploma\/([^/]+)\.pdf$/,
      find: (id) =>
        db.diplomaCertificate.findUnique({
          where: { id },
          select: { userId: true },
        }),
    },
    {
      prefix: "certificates/hub/",
      regex: /^certificates\/hub\/([^/]+)\.pdf$/,
      find: (id) =>
        db.hubCertificate.findUnique({
          where: { id },
          select: { userId: true },
        }),
    },
    {
      prefix: "certificates/volunteer/",
      regex: /^certificates\/volunteer\/([^/]+)\.pdf$/,
      find: (id) =>
        db.volunteerCertificate.findUnique({
          where: { id },
          select: { userId: true },
        }),
    },
  ];

  const match = patterns.find((pattern) => pattern.regex.test(key));
  if (!match) return null;

  if (!userId || !user) return false;
  if (can(user, "admin.settings.edit")) return true;

  const id = match.regex.exec(key)?.[1];
  if (!id || !isSafeDbId(id)) return false;
  const certificate = await match.find(id);
  return certificate?.userId === userId;
}

/**
 * Check if the authenticated user is authorized to access the given storage key.
 *
 * Course files require an authenticated session AND ownership/enrollment.
 * The only anonymous exception is an exact asset of a preview lesson on a
 * published course (explicit marketing content), never the whole course.
 */
async function authorizeKey(
  key: string,
  userId: string,
  user: StorageUser
): Promise<boolean> {
  const isAdmin = user ? can(user, "admin.settings.edit") : false;

  // Course files
  const courseId = extractCourseId(key);
  if (courseId) {
    if (isAdmin) return true;

    if (userId) {
      const course = await db.course.findUnique({
        where: { id: courseId },
        select: { instructorId: true },
      });
      if (course?.instructorId === userId) return true;

      const enrollment = await db.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { status: true },
      });
      if (
        enrollment &&
        (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED")
      ) {
        return true;
      }
    }

    // Anonymous/preview: only the exact files referenced by a preview lesson.
    return isPreviewLessonAsset(courseId, key);
  }

  const certificateOwnerAllowed = await authorizeCertificatePdfKey(
    key,
    userId,
    user,
  );
  if (certificateOwnerAllowed !== null) return certificateOwnerAllowed;

  // Certificate logos — any authenticated user may view (used for previews)
  if (key.startsWith("certificates/logos/")) {
    return !!userId;
  }

  // Instructor profile images (profiles/<userId>/banner|logo) and user
  // avatars (avatars/<userId>-<ts>.<ext>) — intentionally public, they are
  // displayed on the public instructor directory, course pages, diplomas,
  // and the public profile page itself.
  if (key.startsWith("profiles/") || key.startsWith("avatars/")) {
    return true;
  }

  // Support attachments — admin only
  if (key.startsWith("support-attachments/")) {
    return isAdmin;
  }

  // Everything else — admin only
  return isAdmin;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key") ?? "";
  const token = searchParams.get("token");

  if (!isSafeKey(key)) {
    return new NextResponse("Invalid key", { status: 400 });
  }

  // ── Token validation (optional — backward compat) ─────
  if (token) {
    const { key: tokenKey, valid } = validateSignedUrl(token);
    if (!valid || tokenKey !== key) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  // ── Path traversal guard ──────────────────────────────
  const storageRoot = path.join(process.cwd(), "storage");
  const resolved = path.resolve(storageRoot, key);
  if (!resolved.startsWith(storageRoot + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  // ── Auth ──────────────────────────────────────────────
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  let user: Awaited<ReturnType<typeof getUserWithRoles>> = null;
  if (userId) {
    user = await getUserWithRoles(userId);
  }

  // ── Authorization ─────────────────────────────────────
  if (!(await authorizeKey(key, userId ?? "", user))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const ext = path.extname(key).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new NextResponse("Unsupported file type", { status: 415 });
  }

  try {
    const file = await storage.getObject?.(key);
    if (!file) return new NextResponse("Not found", { status: 404 });
    const disposition = INLINE_EXTS.has(ext)
      ? "inline"
      : `attachment; filename="${encodeURIComponent(path.basename(key))}"`;
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": disposition,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
