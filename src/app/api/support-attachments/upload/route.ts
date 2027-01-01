import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import path from "node:path";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { storage } from "@/lib/storage";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif",
  ".pdf", ".txt", ".zip",
] as const;
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
  if (declaredBodyTooLarge(req, MAX_BYTES)) return payloadTooLarge(MAX_BYTES);
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    }

    const { allowed } = await checkRateLimit(
      `support-upload:${session.user.id}`,
      RATE_LIMITS.FORM_SUBMIT
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "RATE_LIMITED: Too many uploads. Please wait." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported file type. Allowed: images, PDF, TXT, ZIP." },
        { status: 415 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File must be under 10 MB" }, { status: 413 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "File is empty" }, { status: 400 });
    }

    // The uploader's id is part of the key so the person who attached a file
    // can open their own attachment; before this, support attachments were
    // readable by admins only and the uploader could not see what they sent.
    const key = `support-attachments/${session.user.id}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = file.type || "application/octet-stream";
    await storage.upload(key, buffer, contentType);

    const fileUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;

    return NextResponse.json({ success: true, fileUrl, fileName: file.name });
  } catch (error) {
    console.error("[support-attachments/upload] failed:", error);
    return apiErrorResponse(error, "support-attachments/upload");
  }
}
