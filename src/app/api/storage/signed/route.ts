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
};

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
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
