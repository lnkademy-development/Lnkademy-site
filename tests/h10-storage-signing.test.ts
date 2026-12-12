import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  delete process.env.BUNNY_STORAGE_ZONE;
  delete process.env.BUNNY_STORAGE_PASSWORD;
  delete process.env.BUNNY_STORAGE_ENDPOINT;
  delete process.env.BUNNY_STORAGE_PUBLIC_URL;
  delete process.env.BUNNY_STORAGE_TOKEN_AUTH_KEY;
});

import { BunnyStorageProvider, storage, validateSignedUrl } from "@/lib/storage";
import {
  BunnyConfigError,
  signBunnyEmbedUrl,
} from "@/lib/services/bunny-stream";

const ENV_KEYS = [
  "STORAGE_SIGNING_SECRET",
  "BETTER_AUTH_SECRET",
  "NEXT_PUBLIC_APP_URL",
  "BUNNY_STREAM_LIBRARY_ID",
  "BUNNY_STREAM_TOKEN_AUTH_KEY",
  "BUNNY_STORAGE_ENDPOINT",
  "BUNNY_STORAGE_ZONE",
  "BUNNY_STORAGE_PASSWORD",
  "BUNNY_STORAGE_PUBLIC_URL",
  "BUNNY_STORAGE_TOKEN_AUTH_KEY",
] as const;

const originalEnv: Record<string, string | undefined> = {};

function setEnv(key: string, value: string) {
  process.env[key] = value;
}

function restoreEnv() {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

beforeEach(() => {
  for (const key of ENV_KEYS) {
    if (!(key in originalEnv)) originalEnv[key] = process.env[key];
  }
  setEnv("STORAGE_SIGNING_SECRET", "local-storage-test-secret");
  setEnv("NEXT_PUBLIC_APP_URL", "https://app.example.test");
  delete process.env.BETTER_AUTH_SECRET;
});

afterEach(() => {
  restoreEnv();
});

describe("H-10 local storage URLs are HMAC-signed and expiring", () => {
  it("round-trips a signed token for the exact key", async () => {
    const url = new URL(await storage.getSignedUrl("course-files/c1/a.mp4", 60));
    const token = url.searchParams.get("token");

    expect(token).toBeTruthy();
    expect(validateSignedUrl(token!)).toEqual({
      key: "course-files/c1/a.mp4",
      valid: true,
    });
  });

  it("rejects a tampered key even when the original signature is kept", async () => {
    const url = new URL(await storage.getSignedUrl("course-files/c1/a.mp4", 60));
    const [payload, signature] = url.searchParams.get("token")!.split(".");
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    data.key = "course-files/c1/paid.zip";
    const forgedPayload = Buffer.from(JSON.stringify(data)).toString("base64url");

    expect(validateSignedUrl(`${forgedPayload}.${signature}`)).toEqual({
      key: "",
      valid: false,
    });
  });

  it("rejects a tampered signature", async () => {
    const url = new URL(await storage.getSignedUrl("course-files/c1/a.mp4", 60));
    const [payload, signature] = url.searchParams.get("token")!.split(".");
    const flipped =
      signature.slice(0, -1) + (signature.endsWith("A") ? "B" : "A");

    expect(validateSignedUrl(`${payload}.${flipped}`).valid).toBe(false);
  });

  it("rejects an expired but correctly signed token", async () => {
    const url = new URL(await storage.getSignedUrl("course-files/c1/a.mp4", -10));
    const token = url.searchParams.get("token")!;

    expect(validateSignedUrl(token)).toEqual({
      key: "course-files/c1/a.mp4",
      valid: false,
    });
  });

  it("fails closed when no signing secret is configured", async () => {
    delete process.env.STORAGE_SIGNING_SECRET;
    delete process.env.BETTER_AUTH_SECRET;

    await expect(storage.getSignedUrl("course-files/c1/a.mp4")).rejects.toThrow(
      /Storage signing secret is not configured/,
    );
  });
});

describe("H-12 Bunny Stream embed signing uses Bunny's documented token", () => {
  it("produces a hex SHA-256 token over tokenKey+videoId+expires", () => {
    setEnv("BUNNY_STREAM_LIBRARY_ID", "library-1");
    setEnv("BUNNY_STREAM_TOKEN_AUTH_KEY", "embed-token-key");

    const url = new URL(signBunnyEmbedUrl("video-1", 600));
    const expires = Number(url.searchParams.get("expires"));
    const token = url.searchParams.get("token");
    const expected = createHash("sha256")
      .update(`embed-token-keyvideo-1${expires}`)
      .digest("hex");

    expect(url.origin).toBe("https://player.mediadelivery.net");
    expect(url.pathname).toBe("/embed/library-1/video-1");
    expect(token).toBe(expected);
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(token).not.toContain("embed-token-key");
  });

  it("fails closed and names only the missing variable", () => {
    setEnv("BUNNY_STREAM_LIBRARY_ID", "library-1");
    delete process.env.BUNNY_STREAM_TOKEN_AUTH_KEY;

    expect(() => signBunnyEmbedUrl("video-1")).toThrow(BunnyConfigError);
    expect(() => signBunnyEmbedUrl("video-1")).toThrow(
      /BUNNY_STREAM_TOKEN_AUTH_KEY/,
    );
  });
});

describe("H-12 Bunny storage URLs use CDN advanced token auth and fail closed", () => {
  beforeEach(() => {
    setEnv("BUNNY_STORAGE_ENDPOINT", "storage.bunnycdn.com");
    setEnv("BUNNY_STORAGE_ZONE", "zone-1");
    setEnv("BUNNY_STORAGE_PASSWORD", "storage-password");
    setEnv("BUNNY_STORAGE_PUBLIC_URL", "https://cdn.example.test");
    setEnv("BUNNY_STORAGE_TOKEN_AUTH_KEY", "cdn-token-key");
  });

  it("signs the path and expiry with HS256 HMAC", async () => {
    const provider = new BunnyStorageProvider();
    const url = new URL(
      await provider.getSignedUrl("course-files/c1/a.mp4", 120),
    );
    const expires = Number(url.searchParams.get("expires"));
    const expected = `HS256-${createHmac("sha256", "cdn-token-key")
      .update(`/course-files/c1/a.mp4${expires}`)
      .digest("base64url")}`;

    expect(url.origin).toBe("https://cdn.example.test");
    expect(url.pathname).toBe("/course-files/c1/a.mp4");
    expect(url.searchParams.get("token")).toBe(expected);
    expect(url.searchParams.get("token")).not.toContain("cdn-token-key");
  });

  it("refuses to emit an unsigned URL when token auth is not configured", async () => {
    delete process.env.BUNNY_STORAGE_TOKEN_AUTH_KEY;
    const provider = new BunnyStorageProvider();

    await expect(provider.getSignedUrl("course-files/c1/a.mp4")).rejects.toThrow(
      /BUNNY_STORAGE_TOKEN_AUTH_KEY/,
    );
  });
});
