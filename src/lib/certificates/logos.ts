import { storage } from "@/lib/storage";
import { getStringSetting, setSetting } from "@/lib/services/settings";
import { isSafeCertificateLogoKey } from "@/lib/certificates/security";

export const PLATFORM_LOGO_SETTING_KEY = "certificate_platform_logo";

/** Storage-prefix for certificate logo assets (platform + instructor). */
export const CERTIFICATE_LOGO_STORAGE_PREFIX = "certificates/logos";

export const LOGO_IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".webp"] as const;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

const LOGO_MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export function logoDataUrlFromBuffer(buffer: Buffer, ext: string): string {
  const mime = LOGO_MIME_BY_EXT[ext.toLowerCase()] ?? "image/png";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

/** Reads a stored object from local disk. Falls back to the storage abstraction
 *  (signed URL + fetch) for remote providers. */
export async function readStorageBuffer(key: string): Promise<Buffer | null> {
  if (!isSafeCertificateLogoKey(key)) return null;
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const storageRoot = path.resolve(process.cwd(), "storage");
    const localPath = path.resolve(storageRoot, key);
    if (!localPath.startsWith(storageRoot + path.sep)) return null;
    return await fs.readFile(localPath);
  } catch {
    try {
      // Prefer an authenticated provider read over a URL round-trip: a private
      // object must never need a public/unsigned URL to be read server-side.
      const object = await storage.getObject?.(key);
      if (object) return object;
      if (storage.getObject) return null;

      const url = await storage.getSignedUrl(key, 60);
      const res = await fetch(url);
      if (!res.ok) return null;
      return Buffer.from(await res.arrayBuffer());
    } catch {
      return null;
    }
  }
}

export async function resolveStorageLogoDataUrl(key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  const buffer = await readStorageBuffer(key);
  if (!buffer) return null;
  const ext = key.includes(".") ? `.${key.split(".").pop()!.toLowerCase()}` : "";

  // Convert SVG → PNG via sharp (jsPDF cannot render SVG)
  if (ext === ".svg" || buffer.subarray(0, 5).toString().trimStart().startsWith("<svg")) {
    try {
      const sharp = (await import("sharp")).default;
      const pngBuf = await sharp(buffer).png().toBuffer();
      return logoDataUrlFromBuffer(pngBuf, ".png");
    } catch {
      return null;
    }
  }

  return logoDataUrlFromBuffer(buffer, ext);
}

// ─── Platform (LNKADEMY) logo — default branding across all certificate types ───

export async function getPlatformLogoKey(): Promise<string | null> {
  const key = await getStringSetting(PLATFORM_LOGO_SETTING_KEY, "");
  return key || null;
}

export async function getPlatformLogoDataUrl(): Promise<string | null> {
  return resolveStorageLogoDataUrl(await getPlatformLogoKey());
}

export async function savePlatformLogoKey(key: string, updatedByUserId: string): Promise<void> {
  await setSetting(
    PLATFORM_LOGO_SETTING_KEY,
    key,
    "STRING",
    "LNKADEMY platform logo storage key rendered on all certificates",
    updatedByUserId,
  );
}

export async function clearPlatformLogo(updatedByUserId: string): Promise<void> {
  await setSetting(
    PLATFORM_LOGO_SETTING_KEY,
    "",
    "STRING",
    "LNKADEMY platform logo storage key rendered on all certificates",
    updatedByUserId,
  );
}

// ─── Instructor logo — per course/diploma one-time preference at setup ───

export function instructorLogoStorageKey(
  instructorId: string,
  scope: "course" | "diploma",
  scopeId: string,
  ext: string,
): string {
  return `${CERTIFICATE_LOGO_STORAGE_PREFIX}/instructors/${instructorId}/${scope}/${scopeId}${ext}`;
}

// ─── Organization logo — partner org logo from a public/signed URL ───

/** Fetches an image URL (e.g. organization logo) and returns a data URL for jsPDF.
 *  SVG images are converted to PNG via sharp since jsPDF does not support SVG. */
export function isBlockedLogoHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    !host ||
    host.endsWith(".") ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".localdomain") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  // Block literal and numeric-encoded IPv4 forms (e.g. 2130706433 / 0x7f000001)
  // as well as every IPv6 literal. DNS names still require deployment-level
  // egress rules because this check cannot stop DNS rebinding.
  const numericHost = /^(?:\d+|0x[0-9a-f]+)(?:\.(?:\d+|0x[0-9a-f]+))*$/;
  if (numericHost.test(host) || host.startsWith("[")) return true;

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  return false;
}

/**
 * Fetches an HTTPS organization logo with manual redirects (a 3xx is treated
 * as failure rather than followed). This prevents redirect-based bypasses of
 * the host checks, but it cannot prevent DNS rebinding after resolution —
 * deployment-level egress restrictions are still required.
 */
export async function resolveUrlLogoDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    isBlockedLogoHost(parsed.hostname)
  ) {
    return null;
  }

  try {
    const res = await fetch(parsed.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const declaredSize = Number(res.headers.get("content-length") ?? "0");
    if (declaredSize > LOGO_MAX_BYTES) return null;

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength > LOGO_MAX_BYTES) return null;
    const buf = Buffer.from(arrayBuf);
    const contentType = res.headers.get("content-type") ?? "";
    const isSvg =
      contentType.includes("svg") ||
      parsed.pathname.toLowerCase().endsWith(".svg") ||
      buf.subarray(0, 5).toString().trimStart().startsWith("<svg");

    if (isSvg) {
      // Convert SVG → PNG via sharp (jsPDF cannot render SVG)
      try {
        const sharp = (await import("sharp")).default;
        const pngBuf = await sharp(buf).png().toBuffer();
        return logoDataUrlFromBuffer(pngBuf, ".png");
      } catch {
        return null;
      }
    }

    let ext = ".png";
    if (contentType.includes("jpeg") || contentType.includes("jpg")) ext = ".jpeg";
    else if (contentType.includes("webp")) ext = ".webp";
    else if (!contentType.includes("png")) return null;
    return logoDataUrlFromBuffer(buf, ext);
  } catch {
    return null;
  }
}
