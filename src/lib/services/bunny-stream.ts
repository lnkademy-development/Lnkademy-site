import { createHmac, createHash, randomUUID } from "node:crypto";

/**
 * Server-only Bunny.net Stream integration.
 *
 * SECURITY PROTOCOL (hard rules, do not violate):
 *  - The Stream API key and the token-auth security key are read from
 *    `process.env` ONLY (`BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_AUTH_KEY`).
 *    Never import from a literal, never log/echo the value, never ship it to
 *    the client (all Bunny calls happen server-side).
 *  - If the API key or security key is undefined, every function throws a
 *    generic ConfigError so callers degrade gracefully instead of leaking.
 *  - Signed playback URLs are generated on the server, carry a short TTL, and
 *    are only ever handed to an authorized (enrolled/owner) client.
 *
 * Playback signing uses Bunny Stream's documented **Embed view token
 * authentication**: `token = HEX(SHA256(tokenKey + videoId + expires))`, with
 * `expires` in Unix seconds, appended to the player embed URL. This is a
 * SHA-256 digest (not an HMAC scheme). CDN pull-zone URLs use Bunny's separate
 * advanced token authentication (`HS256-...` HMAC-SHA256); see
 * `signBunnyPlaybackUrl`. The signing key never touches the browser; the
 * player receives only the final signed URL string.
 *
 * Live Bunny calls are NOT executed from this sandbox (the direct-upload host
 * `upload.bunnycdn.com` does not resolve here and the API key is being
 * rotated). All methods are network-ready; run the manual E2E checklist on a
 * machine with outbound access AFTER the new key is placed in `.env`.
 */

const API_BASE = "https://video.bunnycdn.com/library";
const VIDEO_LIBRARY_BASE = "https://video.bunnycdn.com";

export class BunnyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BunnyConfigError";
  }
}

const REQUIRED_BUNNY_ENV = [
  "BUNNY_STREAM_API_KEY",
  "BUNNY_STREAM_LIBRARY_ID",
  "BUNNY_STREAM_TOKEN_AUTH_KEY",
  "BUNNY_STREAM_CDN_HOSTNAME",
] as const;

/**
 * Fail-fast configuration guard for every Bunny operation.
 *
 * Runs when an operation is invoked, not at module load: the course loader
 * imports this module, so an import-time throw would crash those pages in any
 * environment where Bunny is not configured yet. Callers that can degrade
 * (e.g. an optional embed URL) may still catch BunnyConfigError.
 */
export function assertBunnyConfigured(): void {
  const missing = REQUIRED_BUNNY_ENV.filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    throw new BunnyConfigError(
      `Bunny Stream is not configured; missing environment variable(s): ${missing.join(", ")}`
    );
  }
}

export interface BunnyVideoMeta {
  videoId: string;
  status: string;
}

function getEnv(required: string[], optional: string[]): Record<string, string> {
  assertBunnyConfigured();
  const out: Record<string, string> = {};
  for (const k of required) {
    const v = process.env[k];
    if (!v) throw new BunnyConfigError(`${k} is not configured`);
    out[k] = v;
  }
  for (const k of optional) {
    out[k] = process.env[k] ?? "";
  }
  return out;
}

function streamHeaders(apiKey: string): Record<string, string> {
  return {
    AccessKey: apiKey,
    "Content-Type": "application/json",
  };
}

/** Create a Bunny Stream video object and return its Bunny GUID. */
export async function createBunnyVideo(title: string): Promise<string> {
  const env = getEnv(["BUNNY_STREAM_API_KEY", "BUNNY_STREAM_LIBRARY_ID"], []);
  const res = await fetch(`${API_BASE}/${env.BUNNY_STREAM_LIBRARY_ID}/videos`, {
    method: "POST",
    headers: streamHeaders(env.BUNNY_STREAM_API_KEY),
    body: JSON.stringify({ title }),
  });
  if (!res.ok) {
    throw new Error(`Bunny createVideo failed: HTTP ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { guid?: string };
  if (!json.guid) throw new Error("Bunny createVideo returned no guid");
  return json.guid;
}

/**
 * Upload a video's binary content to Bunny Stream and return its Bunny GUID.
 *
 * Two-step flow: `createBunnyVideo` allocates the video object, then the bytes
 * are PUT to the Stream library endpoint as `application/octet-stream`. The API
 * key stays server-side; callers only ever see the returned GUID.
 */
export async function uploadVideoToBunny(
  file: File | Buffer,
  title: string
): Promise<string> {
  const videoId = await createBunnyVideo(title);
  const env = getEnv(["BUNNY_STREAM_API_KEY", "BUNNY_STREAM_LIBRARY_ID"], []);
  const body = Buffer.isBuffer(file) ? file : Buffer.from(await file.arrayBuffer());

  const res = await fetch(
    `${VIDEO_LIBRARY_BASE}/library/${env.BUNNY_STREAM_LIBRARY_ID}/videos/${videoId}`,
    {
      method: "PUT",
      headers: {
        AccessKey: env.BUNNY_STREAM_API_KEY,
        "Content-Type": "application/octet-stream",
      },
      body,
    }
  );
  if (!res.ok) {
    throw new Error(`Bunny uploadVideo failed: HTTP ${res.status} ${await res.text()}`);
  }

  return videoId;
}

/** Get a Bunny Stream video's status (e.g. pending-processing/finished). */
export async function getBunnyVideoStatus(videoId: string): Promise<string> {
  const env = getEnv(["BUNNY_STREAM_API_KEY", "BUNNY_STREAM_LIBRARY_ID"], []);
  const res = await fetch(
    `${API_BASE}/${env.BUNNY_STREAM_LIBRARY_ID}/videos/${videoId}`,
    { method: "GET", headers: streamHeaders(env.BUNNY_STREAM_API_KEY) }
  );
  if (!res.ok) {
    throw new Error(`Bunny getVideo failed: HTTP ${res.status} ${await res.text()}`);
  }
  const json = (await res.json()) as { status?: number };
  return json.status === 3 ? "finished" : "processing";
}

/**
 * Fetch the first available caption track for a Bunny video and return its
 * plain-text transcript. Returns null when the video has no captions yet.
 */
export async function fetchBunnyTranscript(videoId: string): Promise<string | null> {
  const env = getEnv(["BUNNY_STREAM_API_KEY", "BUNNY_STREAM_LIBRARY_ID"], []);
  const headers = streamHeaders(env.BUNNY_STREAM_API_KEY);
  const captionsUrl = `${API_BASE}/${env.BUNNY_STREAM_LIBRARY_ID}/videos/${videoId}/captions`;

  const listRes = await fetch(captionsUrl, { method: "GET", headers });
  if (listRes.status === 404) return null;
  if (!listRes.ok) {
    throw new Error(`Bunny listCaptions failed: HTTP ${listRes.status} ${await listRes.text()}`);
  }

  const captions = (await listRes.json()) as ({ srclang?: string } | string)[];
  const srclang = captions
    .map((c) => (typeof c === "string" ? c : c?.srclang))
    .find((v): v is string => typeof v === "string" && v.trim().length > 0);
  if (!srclang) return null;

  const captionRes = await fetch(`${captionsUrl}/${encodeURIComponent(srclang)}`, {
    method: "GET",
    headers: { ...headers, Accept: "text/vtt, text/plain;q=0.9" },
  });
  if (captionRes.status === 404) return null;
  if (!captionRes.ok) {
    throw new Error(`Bunny getCaption failed: HTTP ${captionRes.status} ${await captionRes.text()}`);
  }

  return parseCaptionText(await captionRes.text());
}

/** Strip WebVTT/SRT headers, cue timings and inline markup into plain text. */
function parseCaptionText(raw: string): string | null {
  const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
  const textLines: string[] = [];

  for (const line of lines) {
    let text = line.trim();
    if (!text) continue;
    if (/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(text)) continue;
    if (text.includes("-->")) continue;
    if (/^\d+$/.test(text)) continue; // SRT cue index

    text = text
      .replace(/<[^>]+>/g, "")
      .replace(/\{\\[^}]*\}/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .trim();
    if (!text) continue;
    if (textLines[textLines.length - 1] === text) continue; // rolling captions
    textLines.push(text);
  }

  const transcript = textLines.join("\n").trim();
  return transcript.length > 0 ? transcript : null;
}

/**
 * Build a token-signed Bunny playback URL for `path` with a short TTL.
 * Uses bunny.net advanced token authentication (HMAC-SHA256, HS256- base64url).
 */
export function signBunnyPlaybackUrl(
  path: string,
  expiresInSec = 900 // 15 min
): string {
  const env = getEnv(
    ["BUNNY_STREAM_TOKEN_AUTH_KEY", "BUNNY_STREAM_CDN_HOSTNAME"],
    []
  );
  const expires = Math.floor(Date.now() / 1000) + expiresInSec;
  const securityKey = env.BUNNY_STREAM_TOKEN_AUTH_KEY;

  // message = signedUrlPath + expiresTs (+ signingData when present, none here)
  const message = `${path}${expires}`;
  const digest = createHmac("sha256", securityKey).update(message).digest();
  const sig = Buffer.from(digest).toString("base64url");
  const token = `HS256-${sig}`;

  const base = env.BUNNY_STREAM_CDN_HOSTNAME.startsWith("http")
    ? env.BUNNY_STREAM_CDN_HOSTNAME
    : `https://${env.BUNNY_STREAM_CDN_HOSTNAME}`;
  return `${base}${path}?token=${encodeURIComponent(token)}&expires=${expires}`;
}

// Deduplicated video-path helper kept minimal; path formatter inlined above.
export function bunnyVideoPath(videoId: string, suffix = ""): string {
  return `/${videoId}${suffix}`;
}

/**
 * Sign a Bunny Stream **player embed** URL using the library's Embed view token
 * authentication.
 *
 * Bunny's documented algorithm is a hex SHA-256 over `tokenKey + videoId +
 * expires` (Unix seconds), not an HMAC. The URL is only produced server-side
 * for a caller that has already been authorized (enrolled student, course
 * owner, or admin); signing an arbitrary client-supplied video id would make
 * token auth meaningless.
 */
export function signBunnyEmbedUrl(
  videoId: string,
  expiresInSec = 3600,
): string {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID?.trim();
  const tokenKey = process.env.BUNNY_STREAM_TOKEN_AUTH_KEY?.trim();
  const missing = [
    !libraryId && "BUNNY_STREAM_LIBRARY_ID",
    !tokenKey && "BUNNY_STREAM_TOKEN_AUTH_KEY",
  ].filter(Boolean);
  if (missing.length > 0 || !libraryId || !tokenKey) {
    throw new BunnyConfigError(
      `Bunny Stream is not configured; missing environment variable(s): ${missing.join(", ")}`,
    );
  }

  const expires = Math.floor(Date.now() / 1000) + expiresInSec;
  const token = createHash("sha256")
    .update(`${tokenKey}${videoId}${expires}`)
    .digest("hex");
  const query = new URLSearchParams({ token, expires: String(expires) });
  return `https://player.mediadelivery.net/embed/${libraryId}/${videoId}?${query}`;
}

/**
 * Build the Bunny Stream player embed URL for a video without signing.
 * Only use for libraries whose embed token authentication is intentionally
 * disabled; private libraries must use {@link signBunnyEmbedUrl}.
 */
export function bunnyVideoEmbedUrl(videoId: string): string {
  const env = getEnv(["BUNNY_STREAM_LIBRARY_ID"], []);
  return `https://iframe.mediadelivery.net/embed/${env.BUNNY_STREAM_LIBRARY_ID}/${videoId}`;
}

/** Generate a one-time upload signature the CLI/route can pass to Bunny (not used by the browser; kept for parity with save-time semantics). */
export function bunnyUploadSignature(): string {
  const nonce = randomUUID();
  const env = getEnv(["BUNNY_STREAM_API_KEY"], []);
  const hash = createHash("sha256")
    .update(`${env.BUNNY_STREAM_API_KEY}:${nonce}`)
    .digest("hex");
  return `${hash.slice(0, 16)}:${nonce}`;
}
