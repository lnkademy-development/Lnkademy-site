import { storage } from "@/lib/storage";
import { getStringSetting, setSetting } from "@/lib/services/settings";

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
  try {
    const fs = await import("fs/promises");
    const path = await import("path");
    const localPath = path.join(process.cwd(), "storage", key);
    return await fs.readFile(localPath);
  } catch {
    try {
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
