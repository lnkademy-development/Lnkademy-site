import path from "node:path";
import type { StorageProvider } from "../storage";

/**
 * Local disk, the development default: files live under STORAGE_DIR (./storage).
 * Nothing here is new behaviour — it is the old provider, moved behind the
 * interface so production can pick something that survives a redeploy.
 */
export function validateLocalSignedToken(token: string): { key: string; valid: boolean } {
  try {
    const data = JSON.parse(Buffer.from(token, "base64url").toString("utf-8"));
    return { key: data.key, valid: data.expires > Date.now() };
  } catch {
    return { key: "", valid: false };
  }
}

export function createLocalDriver(baseDir: string = process.env.STORAGE_DIR ?? "./storage"): StorageProvider {
  const root = path.resolve(process.cwd(), baseDir);

  function resolveKey(key: string): string {
    const resolved = path.resolve(root, key);
    if (resolved !== root && !resolved.startsWith(root + path.sep)) {
      throw new Error(`Storage key escapes the storage root: ${key}`);
    }
    return resolved;
  }

  return {
    kind: "local",

    async upload(key, file, _contentType) {
      const fs = await import("node:fs/promises");
      const filePath = resolveKey(key);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, file);
      return key;
    },

    async delete(key) {
      const fs = await import("node:fs/promises");
      await fs.unlink(resolveKey(key));
    },

    async getSignedUrl(key, expiresIn = 900) {
      const token = Buffer.from(JSON.stringify({ key, expires: Date.now() + expiresIn * 1000 })).toString("base64url");
      const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
      return `${appUrl}/api/storage/signed?key=${encodeURIComponent(key)}&token=${token}`;
    },

    async read(key) {
      const fs = await import("node:fs/promises");
      try {
        return await fs.readFile(resolveKey(key));
      } catch {
        return null;
      }
    },

    async exists(key) {
      const fs = await import("node:fs/promises");
      try {
        await fs.access(resolveKey(key));
        return true;
      } catch {
        return false;
      }
    },

    async healthCheck() {
      // A write, not a stat: the directory can exist and still be read-only for
      // the user the app runs as, which only shows up on the first upload.
      const fs = await import("node:fs/promises");
      await fs.mkdir(root, { recursive: true });
      const probe = path.join(root, ".health-probe");
      await fs.writeFile(probe, "ok");
      await fs.unlink(probe);
    },
  };
}
