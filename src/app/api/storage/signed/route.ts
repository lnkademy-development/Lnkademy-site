import { NextRequest, NextResponse } from "next/server";
import path from "path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getUserWithRoles, can } from "@/lib/authorization";
import { db } from "@/lib/db";
import { storage, validateSignedUrl } from "@/lib/storage";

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

/**
 * Check if the authenticated user is authorized to access the given storage key.
 * Unauthenticated users may access course-files for courses that have preview
 * lessons (marketing preview content).
 */
async function authorizeKey(
  key: string,
  userId: string,
  user: Awaited<ReturnType<typeof getUserWithRoles>>
): Promise<boolean> {
  const isAdmin = user ? can(user, "admin.settings.edit") : false;

  // Course files
  const courseId = extractCourseId(key);
  if (courseId) {
    if (isAdmin) return true;

    // Authenticated: check enrollment or ownership
    if (userId) {
      const course = await db.course.findUnique({
        where: { id: courseId },
        select: { instructorId: true },
      });
      if (course?.instructorId === userId) return true;

      const enrollment = await db.enrollment.findUnique({
        where: { userId_courseId: { userId, courseId } },
        select: { id: true },
      });
      if (enrollment) return true;
    }

    // Unauthenticated or not enrolled: allow if course has preview lessons
    // (preview content is public marketing material)
    const hasPreview = await db.lesson.findFirst({
      where: { isPreview: true, module: { courseId } },
      select: { id: true },
    });
    return !!hasPreview;
  }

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

  // Support attachments — the learner who uploaded it, and admins. Keys are
  // support-attachments/<userId>/<date>/<uuid><ext>. Keys written before the
  // owner was recorded (support-attachments/<date>/<uuid><ext>) stay admin-only:
  // nothing in them identifies an uploader, and guessing one would be worse
  // than leaving them with the people who already had access.
  if (key.startsWith("support-attachments/")) {
    if (isAdmin) return true;
    const segment = key.split("/")[1] ?? "";
    const looksLikeDate = /^\d{4}-\d{2}-\d{2}$/.test(segment);
    return !!userId && segment !== "" && !looksLikeDate && segment === userId;
  }

  // Top-up receipts — the learner who uploaded the proof, and admins. The key
  // is topup-receipts/<userId>/<uuid><ext>, so ownership is the second segment:
  // a learner opening their own receipt is the point, and anyone else's is not.
  if (key.startsWith("topup-receipts/")) {
    if (isAdmin) return true;
    const ownerId = key.split("/")[1] ?? "";
    return !!userId && ownerId !== "" && ownerId === userId;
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

  // ── Key guard ─────────────────────────────────────────
  // The driver resolves the key inside its own root (local) or namespaces it in
  // the bucket (s3), so a traversal attempt cannot reach outside either one.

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
    const file = await storage.read(key);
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
