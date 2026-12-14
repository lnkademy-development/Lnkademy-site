import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { storage } from "@/lib/storage";
import { uploadVideoToBunny } from "@/lib/services/bunny-stream";
import { signBunnyStatusToken } from "@/lib/services/bunny-status-token";

export const runtime = "nodejs";
export const maxDuration = 300;

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov", ".m4v", ".ogv"] as const;
const ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".md",
  ".csv",
  ".zip",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
] as const;

const VIDEO_MAX_BYTES = 500 * 1024 * 1024;
const ATTACHMENT_MAX_BYTES = 50 * 1024 * 1024;

/**
 * Authenticated multipart upload for course content files (lesson videos and
 * lesson attachments). The instructor must own the course (or be an admin).
 * Files are stored under course-files/<courseId>/<purpose>/ via the storage
 * abstraction and referenced by a stable signed URL. Scoping by course keeps
 * uploads working in the authoring wizard before a lesson row exists. Limits
 * are server-authoritative (extension allowlist + max size per purpose).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const user = await getUserWithRoles(session.user.id);
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    if (!can(user, "course.edit")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const formData = await req.formData();
    const courseId = formData.get("courseId");
    const purpose = formData.get("purpose");
    const file = formData.get("file");

    if (typeof courseId !== "string" || !file || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }
    if (purpose !== "video" && purpose !== "attachment") {
      return NextResponse.json({ error: "INVALID_PURPOSE" }, { status: 400 });
    }

    const course = await db.course.findUnique({
      where: { id: courseId },
      select: { instructorId: true },
    });
    if (!course) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const isAdmin = can(user, "admin.settings.edit");
    if (course.instructorId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const allowlist = purpose === "video" ? VIDEO_EXTENSIONS : ATTACHMENT_EXTENSIONS;
    if (!(allowlist as readonly string[]).includes(ext)) {
      return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
    }

    const maxBytes = purpose === "video" ? VIDEO_MAX_BYTES : ATTACHMENT_MAX_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "EMPTY_FILE" }, { status: 400 });
    }

    // Videos are streamed through Bunny.net instead of local storage, so they
    // are never written to disk and playback is served by Bunny's CDN.
    if (file.type.startsWith("video/")) {
      const bunnyVideoId = await uploadVideoToBunny(file, path.parse(file.name).name);
      const uploadToken = signBunnyStatusToken({
        videoId: bunnyVideoId,
        courseId,
        uploaderUserId: session.user.id,
      });
      return NextResponse.json({ bunnyVideoId, type: "bunny", uploadToken });
    }

    const key = `course-files/${courseId}/${purpose}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "application/octet-stream");

    return NextResponse.json({
      url: `/api/storage/signed?key=${encodeURIComponent(key)}`,
      key,
      name: file.name,
      size: file.size,
    });
  } catch (error) {
    console.error("[course-files/upload] failed:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
