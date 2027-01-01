import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { storage } from "@/lib/storage";
import { completeRequestDelivery } from "@/actions/analytics";

export const runtime = "nodejs";
export const maxDuration = 60;

const ALLOWED_EXTENSIONS = [".pdf"] as const;
const MAX_BYTES = 20 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
  if (declaredBodyTooLarge(req, MAX_BYTES)) return payloadTooLarge(MAX_BYTES);
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const user = await getUserWithRoles(session.user.id);
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    if (!can(user, "superadmin.analytics.view")) {
      return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
    }

    const formData = await req.formData();
    const requestId = formData.get("requestId");
    const file = formData.get("file");

    if (typeof requestId !== "string" || !file || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
    if (!request) {
      return NextResponse.json({ error: "NOT_FOUND: Request not found" }, { status: 404 });
    }
    if (request.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "CONFLICT: Only IN_PROGRESS requests can receive uploads" }, { status: 409 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE: Only PDF files are accepted" }, { status: 415 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "FILE_TOO_LARGE: Maximum 20MB" }, { status: 413 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "EMPTY_FILE" }, { status: 400 });
    }

    const key = `analytics-reports/${requestId}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "application/pdf");

    const fileUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;
    await completeRequestDelivery(requestId, fileUrl, file.name);

    return NextResponse.json({
      success: true,
      requestId,
      fileUrl,
      fileName: file.name,
    });
  } catch (error) {
    console.error("[analytics-report/upload] failed:", error);
    return apiErrorResponse(error, "admin/analytics-report/upload");
  }
}
