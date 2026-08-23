import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { validateSignedUrl } from "@/lib/storage";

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

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key") ?? "";
  const token = searchParams.get("token");

  if (!isSafeKey(key)) {
    return new NextResponse("Invalid key", { status: 400 });
  }

  const storageRoot = path.join(process.cwd(), "storage");
  const resolved = path.resolve(storageRoot, key);
  if (!resolved.startsWith(storageRoot + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (token) {
    const { key: tokenKey, valid } = validateSignedUrl(token);
    if (!valid || tokenKey !== key) {
      return new NextResponse("Forbidden", { status: 403 });
    }
  }

  const ext = path.extname(key).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return new NextResponse("Unsupported file type", { status: 415 });
  }

  try {
    const file = await fs.readFile(resolved);
    const disposition = INLINE_EXTS.has(ext)
      ? "inline"
      : `attachment; filename="${encodeURIComponent(path.basename(key))}"`;
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=3600",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
