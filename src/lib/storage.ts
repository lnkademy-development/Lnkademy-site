export interface StorageProvider {
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
  upload(key: string, file: Buffer, contentType: string): Promise<string>;
  delete(key: string): Promise<void>;
  getPublicUrl?(key: string): string;
}

class LocalStorageProvider implements StorageProvider {
  private baseUrl: string;

  constructor(baseUrl: string = "./storage") {
    this.baseUrl = baseUrl;
  }

  async getSignedUrl(key: string, expiresIn: number = 900): Promise<string> {
    const token = Buffer.from(
      JSON.stringify({ key, expires: Date.now() + expiresIn * 1000 })
    ).toString("base64url");
    return `${process.env.NEXT_PUBLIC_APP_URL}/api/storage/signed?key=${encodeURIComponent(key)}&token=${token}`;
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
}

export const storage: StorageProvider = new LocalStorageProvider();

export function validateSignedUrl(token: string): { key: string; valid: boolean } {
  try {
    const data = JSON.parse(
      Buffer.from(token, "base64url").toString("utf-8")
    );
    return {
      key: data.key,
      valid: data.expires > Date.now(),
    };
  } catch {
    return { key: "", valid: false };
  }
}
