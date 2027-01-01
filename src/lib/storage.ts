import { createLocalDriver, validateLocalSignedToken } from "./storage-drivers/local";
import { createS3Driver } from "./storage-drivers/s3";

/**
 * Where uploaded files live.
 *
 * Everything that stores or serves a file — top-up proofs, issued certificate
 * PDFs, course assets, profile images, support attachments — goes through this
 * interface. The local driver keeps the old behaviour (files under ./storage)
 * and is what development uses with no configuration. The S3 driver talks to
 * any S3-compatible bucket (S3, R2, Backblaze B2, Bunny Storage, MinIO), which
 * is what production needs: a redeploy must not take the admin's review queue
 * or a student's earned certificate with it.
 */
export interface StorageProvider {
  /** Which driver is live. Logged at boot so a deploy can be checked at a glance. */
  readonly kind: "local" | "s3";
  upload(key: string, file: Buffer, contentType: string): Promise<string>;
  delete(key: string): Promise<void>;
  /** A short-lived URL a browser can open. */
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
  /** The bytes themselves, for server-side readers. */
  read(key: string): Promise<Buffer | null>;
  exists(key: string): Promise<boolean>;
  /** Prove the backend is reachable and writable. Throws when it is not. */
  healthCheck(): Promise<void>;
}

export type StorageDriverName = "local" | "s3";

/**
 * STORAGE_DRIVER wins when set. Otherwise an S3 bucket in the environment means
 * S3 was intended, and anything else falls back to local so a development box
 * needs no configuration at all.
 */
export function resolveStorageDriver(): StorageDriverName {
  const configured = process.env.STORAGE_DRIVER?.trim().toLowerCase();
  if (configured) {
    if (configured !== "local" && configured !== "s3") {
      throw new Error(
        `STORAGE_DRIVER must be "local" or "s3" (got "${configured}"). ` +
          `Refusing to guess: a typo here silently writes uploads to a disk that a redeploy will erase.`,
      );
    }
    return configured;
  }
  return process.env.S3_BUCKET?.trim() ? "s3" : "local";
}

function buildStorage(): StorageProvider {
  return resolveStorageDriver() === "s3" ? createS3Driver() : createLocalDriver();
}

export const storage: StorageProvider = buildStorage();

/** Token check for the local driver's signed links. */
export function validateSignedUrl(token: string): { key: string; valid: boolean } {
  return validateLocalSignedToken(token);
}
