import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { getBunnyVideoStatus } from "@/lib/services/bunny-stream";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  isPlausibleBunnyVideoId,
  verifyBunnyStatusToken,
} from "@/lib/services/bunny-status-token";

export const runtime = "nodejs";

/**
 * Poll a Bunny Stream video's encoding status.
 *
 * Security: requires an authenticated, authorized course editor/owner/admin and
 * a short-lived server-signed upload token that binds the video ID to a course
 * and the original uploader. This prevents arbitrary video-ID probing.
 */
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const { allowed } = await checkRateLimit(
    `bunny-status:${session.user.id}`,
    RATE_LIMITS.BUNNY_STATUS_POLL,
  );
  if (!allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const videoId =
    body && typeof body === "object" && typeof (body as { videoId?: unknown }).videoId === "string"
      ? (body as { videoId: string }).videoId
      : "";
  const uploadToken =
    body && typeof body === "object" && typeof (body as { uploadToken?: unknown }).uploadToken === "string"
      ? (body as { uploadToken: string }).uploadToken
      : "";

  if (!isPlausibleBunnyVideoId(videoId) || !uploadToken) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const verified = verifyBunnyStatusToken(uploadToken);
  if (!verified.ok) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const { payload } = verified;
  if (payload.vid !== videoId) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  // Re-authorize access to the bound course. The token proves this video was
  // uploaded for this course by an authorized uploader, but access must still be
  // valid now (revoked permissions/ownership must not retain access).
  const user = await getUserWithRoles(session.user.id);
  if (!user || !can(user, "course.edit")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const course = await db.course.findUnique({
    where: { id: payload.cid },
    select: { instructorId: true },
  });
  if (!course) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const isAdmin = can(user, "admin.settings.edit");
  const isOwner = course.instructorId === session.user.id;
  if (!isOwner && !isAdmin) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  try {
    const status = await getBunnyVideoStatus(videoId);
    return NextResponse.json({
      status: status === "finished" ? "finished" : "processing",
    });
  } catch (error) {
    console.error("[bunny/status] failed:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
