import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl as presign } from "@aws-sdk/s3-request-presigner";
import type { StorageProvider } from "../storage";

/**
 * Any S3-compatible bucket. One driver covers AWS S3, Cloudflare R2, Backblaze
 * B2, Bunny Storage and MinIO; they differ only in endpoint and path style.
 *
 * Required: S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY.
 * Optional: S3_REGION (default "auto", what R2 wants), S3_ENDPOINT (set for
 * anything that is not AWS), S3_FORCE_PATH_STYLE ("true" for MinIO and some
 * B2/Bunny endpoints), S3_PUBLIC_BASE_URL (only if the bucket is public).
 *
 * Misconfiguration throws here, at boot, rather than at the first upload: an
 * admin approving a top-up is the worst possible moment to discover the bucket
 * name is wrong.
 */
export function createS3Driver(): StorageProvider {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY?.trim();

  const missing = [
    !bucket && "S3_BUCKET",
    !accessKeyId && "S3_ACCESS_KEY_ID",
    !secretAccessKey && "S3_SECRET_ACCESS_KEY",
  ].filter(Boolean);

  if (missing.length > 0) {
    throw new Error(
      `STORAGE_DRIVER=s3 is set but ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} missing. ` +
        `Uploads would fail on the first write; refusing to start.`,
    );
  }

  const client = new S3Client({
    region: process.env.S3_REGION?.trim() || "auto",
    endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE?.trim() === "true",
    credentials: { accessKeyId: accessKeyId!, secretAccessKey: secretAccessKey! },
  });

  return {
    kind: "s3",

    async upload(key, file, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket!,
          Key: key,
          Body: file,
          ContentType: contentType,
          // Uploaded proofs and certificates are private: they are only ever
          // handed out through a short-lived signed link.
          CacheControl: "private, max-age=0",
        }),
      );
      return key;
    },

    async delete(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket!, Key: key }));
    },

    async getSignedUrl(key, expiresIn = 900) {
      return presign(client, new GetObjectCommand({ Bucket: bucket!, Key: key }), { expiresIn });
    },

    async read(key) {
      try {
        const res = await client.send(new GetObjectCommand({ Bucket: bucket!, Key: key }));
        if (!res.Body) return null;
        return Buffer.from(await res.Body.transformToByteArray());
      } catch {
        return null;
      }
    },

    async exists(key) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket!, Key: key }));
        return true;
      } catch {
        return false;
      }
    },

    async healthCheck() {
      // HeadBucket proves the endpoint answers and the credentials are accepted.
      await client.send(new HeadBucketCommand({ Bucket: bucket! }));
    },
  };
}
