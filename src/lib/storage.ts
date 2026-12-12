export interface StorageProvider {
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
  upload(key: string, file: Buffer, contentType: string): Promise<string>;
  delete(key: string): Promise<void>;
  getObject?(key: string): Promise<Buffer | null>;
  getPublicUrl?(key: string): string;
}

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Secret used to sign local storage URLs. In production this must be an
 * explicit high-entropy value; BETTER_AUTH_SECRET is accepted as a fallback so
 * existing deployments do not hand out unsigned URLs. Never returned to a
 * client.
 */
function getStorageSigningSecret(): string {
  const secret =
    process.env.STORAGE_SIGNING_SECRET ?? process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Storage signing secret is not configured; set STORAGE_SIGNING_SECRET or BETTER_AUTH_SECRET",
    );
  }
  return secret;
}

function signStoragePayload(payload: string): string {
  return createHmac("sha256", getStorageSigningSecret())
    .update(payload)
    .digest("base64url");
}

class LocalStorageProvider implements StorageProvider {
  private baseUrl: string;

  constructor(baseUrl: string = "./storage") {
    this.baseUrl = baseUrl;
  }

  async getSignedUrl(key: string, expiresIn: number = 900): Promise<string> {
    const expires = Date.now() + expiresIn * 1000;
    const payload = Buffer.from(JSON.stringify({ key, expires })).toString(
      "base64url",
    );
    const signature = signStoragePayload(payload);
    const token = `${payload}.${signature}`;
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/storage/signed?key=${encodeURIComponent(key)}&token=${encodeURIComponent(token)}`;
  }

  async upload(key: string, file: Buffer, _contentType: string): Promise<string> {
    const fs = await import("fs/promises");
    const path = await import("path");
    const filePath = path.join(this.baseUrl, key);
    const dir = path.dirname(filePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(filePath, file);
    return key;
  }

  async delete(key: string): Promise<void> {
    const fs = await import("fs/promises");
    const path = await import("path");
    const filePath = path.join(this.baseUrl, key);
    await fs.unlink(filePath);
  }

  async getObject(key: string): Promise<Buffer | null> {
    const fs = await import("fs/promises");
    const path = await import("path");
    try {
      return await fs.readFile(path.join(this.baseUrl, key));
    } catch {
      return null;
    }
  }
}

export class BunnyStorageProvider implements StorageProvider {
  private endpoint: string;
  private zone: string;
  private password: string;

  constructor() {
    const endpoint = process.env.BUNNY_STORAGE_ENDPOINT;
    const zone = process.env.BUNNY_STORAGE_ZONE;
    const password = process.env.BUNNY_STORAGE_PASSWORD;

    if (!endpoint || !zone || !password) {
      const missing = [
        !endpoint && "BUNNY_STORAGE_ENDPOINT",
        !zone && "BUNNY_STORAGE_ZONE",
        !password && "BUNNY_STORAGE_PASSWORD",
      ].filter(Boolean);
      throw new Error(
        `Bunny Storage is not configured; missing environment variable(s): ${missing.join(", ")}`
      );
    }

    this.endpoint = endpoint;
    this.zone = zone;
    this.password = password;
  }

  private get baseUrl(): string {
    const endpoint = this.endpoint
      .replace(/^https?:\/\//, "")
      // Bunny's "-s3." host speaks the S3 API; the AccessKey HTTP API uses
      // the regional host (e.g. uk.storage.bunnycdn.com).
      .replace(/-s3\./, ".");
    return `https://${endpoint}/${this.zone}`;
  }

  async getSignedUrl(key: string, expiresIn: number = 900): Promise<string> {
    const publicUrl = process.env.BUNNY_STORAGE_PUBLIC_URL;
    if (!publicUrl) {
      throw new Error(
        "Bunny Storage is not configured; missing environment variable(s): BUNNY_STORAGE_PUBLIC_URL"
      );
    }

    const tokenAuthKey = process.env.BUNNY_STORAGE_TOKEN_AUTH_KEY;
    if (!tokenAuthKey) {
      // Fail closed: a permanent, unsigned URL would bypass the application's
      // authorization checks entirely. Bunny pull zones must have token
      // authentication enabled and the key configured server-side.
      throw new Error(
        "Bunny Storage token authentication is not configured; set BUNNY_STORAGE_TOKEN_AUTH_KEY"
      );
    }

    const base = publicUrl.replace(/\/+$/, "");
    const path = `/${key.replace(/^\/+/, "")}`;
    const expires = Math.floor(Date.now() / 1000) + expiresIn;
    // Bunny CDN advanced token authentication: HS256-<base64url HMAC-SHA256>
    // over "<url path><expires>". This is Bunny's documented scheme; the key
    // never leaves the server.
    const digest = createHmac("sha256", tokenAuthKey)
      .update(`${path}${expires}`)
      .digest();
    const token = `HS256-${digest.toString("base64url")}`;
    return `${base}${path}?token=${encodeURIComponent(token)}&expires=${expires}`;
  }

  async upload(key: string, file: Buffer, _contentType: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}/${key}`, {
      method: "PUT",
      headers: {
        AccessKey: this.password,
        "Content-Type": "application/octet-stream",
      },
      body: file,
    });
    if (!res.ok) {
      throw new Error(`Bunny upload failed: HTTP ${res.status} ${await res.text()}`);
    }
    return key;
  }

  async delete(key: string): Promise<void> {
    const res = await fetch(`${this.baseUrl}/${key}`, {
      method: "DELETE",
      headers: { AccessKey: this.password },
    });
    if (!res.ok) {
      throw new Error(`Bunny delete failed: HTTP ${res.status} ${await res.text()}`);
    }
  }

  async getObject(key: string): Promise<Buffer | null> {
    const res = await fetch(`${this.baseUrl}/${key}`, {
      headers: { AccessKey: this.password },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Bunny read failed: HTTP ${res.status} ${await res.text()}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}

export const storage: StorageProvider =
  process.env.BUNNY_STORAGE_ZONE &&
  process.env.BUNNY_STORAGE_PASSWORD &&
  process.env.BUNNY_STORAGE_ENDPOINT
    ? new BunnyStorageProvider()
    : new LocalStorageProvider();

export function validateSignedUrl(token: string): { key: string; valid: boolean } {
  try {
    const [payload, signature] = token.split(".");
    if (!payload || !signature) return { key: "", valid: false };

    const expected = signStoragePayload(payload);
    const provided = Buffer.from(signature, "base64url");
    const expectedBuf = Buffer.from(expected, "base64url");
    if (
      provided.length !== expectedBuf.length ||
      !timingSafeEqual(provided, expectedBuf)
    ) {
      return { key: "", valid: false };
    }

    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    return {
      key: typeof data.key === "string" ? data.key : "",
      valid: typeof data.expires === "number" && data.expires > Date.now(),
    };
  } catch {
    return { key: "", valid: false };
  }
}
