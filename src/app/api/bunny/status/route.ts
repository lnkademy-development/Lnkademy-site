import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getBunnyVideoStatus } from "@/lib/services/bunny-stream";

export const runtime = "nodejs";

/**
 * Poll a Bunny Stream video's encoding status.
 *
 * Used by the lesson wizard after a video upload so the lesson's
 * `bunnyUploadStatus` can move from "processing" to "finished" without
 * blocking the instructor on the encoding queue.
 */
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const videoId = req.nextUrl.searchParams.get("videoId");
  if (!videoId) {
    return NextResponse.json({ status: "error" }, { status: 400 });
  }

  try {
    const status = await getBunnyVideoStatus(videoId);
    return NextResponse.json({
      status: status === "finished" ? "finished" : "processing",
    });
  } catch (error) {
    // This one keeps its own shape: the wizard reads `status`, and a 500 here
    // means the upstream encoding service failed, not that the caller erred.
    console.error("[bunny/status] failed:", error);
    return NextResponse.json({ status: "error" }, { status: 500 });
  }
}
