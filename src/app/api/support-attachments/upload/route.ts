import { NextRequest, NextResponse } from "next/server";
import path from "node:path";
import { storage } from "@/lib/storage";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".gif",
  ".pdf", ".txt", ".zip",
] as const;
const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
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

    const key = `support-attachments/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = file.type || "application/octet-stream";
    await storage.upload(key, buffer, contentType);

    const fileUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;

    return NextResponse.json({ success: true, fileUrl, fileName: file.name });
  } catch (error) {
    console.error("[support-attachments/upload] failed:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
