import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { storage } from "@/lib/storage";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";

// A screenshot or a bank confirmation. Images cover InstaPay, wallet apps and phone
// screenshots; PDF covers a downloaded transfer receipt.
const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".pdf"] as const;
const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Upload proof of a transfer for a wallet top-up.
 *
 * The learner attaches the screenshot of the transfer they made; the file is stored
 * through the app's existing storage abstraction under topup-receipts/<userId>/ and
 * the returned key is what the top-up request carries in receiptUrl. The admin queue
 * turns that key into a short-lived signed link, so nothing expires in the database.
 *
 * Anyone signed in may upload, but only into their own folder, and the upload is rate
 * limited per user. Size and type are enforced here, not in the browser.
 */
export async function POST(req: NextRequest) {
  try {
  if (declaredBodyTooLarge(req, MAX_BYTES)) return payloadTooLarge(MAX_BYTES);
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }
    const userId = session.user.id;

    const { allowed } = await checkRateLimit(`topup-receipt:${userId}`, RATE_LIMITS.TOP_UP);
    if (!allowed) {
      return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "EMPTY_FILE" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
    }

    const key = `topup-receipts/${userId}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "application/octet-stream");

    return NextResponse.json({ key, name: file.name, size: file.size });
  } catch (error) {
    console.error("[topup-receipt/upload] failed", error);
    return apiErrorResponse(error, "topup-receipt/upload");
  }
}
