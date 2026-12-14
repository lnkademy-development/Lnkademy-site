import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  findCourse: vi.fn(),
  checkRateLimit: vi.fn(),
  getBunnyVideoStatus: vi.fn(),
  uploadVideoToBunny: vi.fn(),
  storageUpload: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/lib/authorization", () => ({
  getUserWithRoles: mocks.getUserWithRoles,
  can: mocks.can,
}));

vi.mock("@/lib/db", () => ({
  db: { course: { findUnique: mocks.findCourse } },
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { BUNNY_STATUS_POLL: { points: 30, duration: 60 } },
}));

vi.mock("@/lib/services/bunny-stream", () => ({
  getBunnyVideoStatus: mocks.getBunnyVideoStatus,
  uploadVideoToBunny: mocks.uploadVideoToBunny,
}));

vi.mock("@/lib/storage", () => ({
  storage: { upload: mocks.storageUpload },
}));

import { NextRequest } from "next/server";
import { POST as statusPost } from "@/app/api/bunny/status/route";
import { POST as uploadPost } from "@/app/api/course-files/upload/route";
import {
  signBunnyStatusToken,
  verifyBunnyStatusToken,
} from "@/lib/services/bunny-status-token";

const ENV_KEYS = ["STORAGE_SIGNING_SECRET", "BETTER_AUTH_SECRET"] as const;
const originalEnv: Record<string, string | undefined> = {};

function setEnv() {
  for (const k of ENV_KEYS) if (!(k in originalEnv)) originalEnv[k] = process.env[k];
  process.env.STORAGE_SIGNING_SECRET = "test-bunny-status-secret";
  delete process.env.BETTER_AUTH_SECRET;
}
function restoreEnv() {
  for (const k of ENV_KEYS) {
    const v = originalEnv[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

function makeStatusReq(body: unknown) {
  return new NextRequest("http://localhost/api/bunny/status", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function ownerUser(id = "u-owner") {
  return { id, roles: [] };
}

beforeEach(() => {
  setEnv();
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.checkRateLimit.mockResolvedValue({ allowed: true, retryAfterMs: 0 });
  mocks.getSession.mockResolvedValue({ user: { id: "u-owner" } });
  mocks.getUserWithRoles.mockResolvedValue(ownerUser());
  mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "course.edit" || perm === "admin.settings.edit" ? true : false);
  mocks.findCourse.mockResolvedValue({ instructorId: "u-owner" });
  mocks.getBunnyVideoStatus.mockResolvedValue("processing");
  mocks.uploadVideoToBunny.mockResolvedValue("vid-123");
  mocks.storageUpload.mockResolvedValue("key");
});

afterEach(() => {
  restoreEnv();
});

describe("bunny status token helper", () => {
  it("signs and verifies a bound token", () => {
    const token = signBunnyStatusToken({
      videoId: "vid-1",
      courseId: "course-1",
      uploaderUserId: "u1",
      nowMs: 1000,
      ttlSeconds: 60,
    });
    const res = verifyBunnyStatusToken(token, 30_000);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload).toMatchObject({
        vid: "vid-1",
        cid: "course-1",
        uid: "u1",
        purpose: "bunny_status",
      });
    }
  });

  it("rejects expired token", () => {
    const token = signBunnyStatusToken({
      videoId: "vid-1",
      courseId: "course-1",
      uploaderUserId: "u1",
      nowMs: 1000,
      ttlSeconds: 1,
    });
    const res = verifyBunnyStatusToken(token, 5000);
    expect(res).toEqual({ ok: false, error: "EXPIRED_TOKEN" });
  });

  it("rejects invalid signature", () => {
    const token = signBunnyStatusToken({
      videoId: "vid-1",
      courseId: "course-1",
      uploaderUserId: "u1",
      nowMs: 1000,
      ttlSeconds: 60,
    });
    const bad = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    const res = verifyBunnyStatusToken(bad, 2000);
    expect(res.ok).toBe(false);
  });

  it("rejects malformed token", () => {
    expect(verifyBunnyStatusToken("not-a-token").ok).toBe(false);
  });
});

describe("POST /api/bunny/status", () => {
  it("rejects unauthenticated requests", async () => {
    mocks.getSession.mockResolvedValue(null);
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: "x.y" }));
    expect(res.status).toBe(401);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects missing/malformed token", async () => {
    const res = await statusPost(makeStatusReq({ videoId: "vid-1" }));
    expect(res.status).toBe(400);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects invalid signature", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    const bad = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: bad }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects expired token", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner", nowMs: 1000, ttlSeconds: 1 });
    const realNow = Date.now;
    Date.now = () => 5000;
    try {
      const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
      expect(res.status).toBe(403);
    } finally {
      Date.now = realNow;
    }
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects mismatched video id", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    const res = await statusPost(makeStatusReq({ videoId: "vid-other", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects user without course.edit permission", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "admin.settings.edit" ? false : false);
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects authorized editor who is not owner/admin for bound course", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "course.edit");
    mocks.findCourse.mockResolvedValue({ instructorId: "someone-else" });
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects revoked original uploader (no longer owner/admin)", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "course.edit"); // has course.edit but not admin
    mocks.findCourse.mockResolvedValue({ instructorId: "new-owner" }); // no longer owner
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("allows authorized original uploader who still owns course", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "processing" });
    expect(mocks.getBunnyVideoStatus).toHaveBeenCalledWith("vid-1");
  });

  it("allows current authorized course owner/admin different from uploader", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "original-uploader" });
    mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1" });
    mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "course.edit" || perm === "admin.settings.edit");
    mocks.findCourse.mockResolvedValue({ instructorId: "someone-else" });
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(200);
    expect(mocks.getBunnyVideoStatus).toHaveBeenCalledWith("vid-1");
  });

  it("rate limits polling", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.checkRateLimit.mockResolvedValue({ allowed: false, retryAfterMs: 1000 });
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(429);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("does not call Bunny when authorization fails", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.findCourse.mockResolvedValue({ instructorId: "other" });
    mocks.can.mockImplementation((_user: unknown, perm: string) => perm === "course.edit");
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON body", async () => {
    const req = new NextRequest("http://localhost/api/bunny/status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not-json",
    });
    const res = await statusPost(req);
    expect(res.status).toBe(400);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects missing, empty, non-string, and invalid-format videoId", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    const cases = [
      {},
      { uploadToken: token },
      { videoId: "", uploadToken: token },
      { videoId: 123, uploadToken: token },
      { videoId: "bad/id", uploadToken: token },
      { videoId: "a".repeat(129), uploadToken: token },
    ];
    for (const body of cases) {
      const res = await statusPost(makeStatusReq(body));
      expect(res.status).toBe(400);
    }
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects oversized upload token", async () => {
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: "a".repeat(5000) }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects wrong token purpose", async () => {
    const payloadB64 = Buffer.from(
      JSON.stringify({
        vid: "vid-1",
        cid: "c1",
        uid: "u-owner",
        purpose: "other",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url");
    const sig = createHmac("sha256", "test-bunny-status-secret")
      .update(`lnkademy.bunny-status.v1.${payloadB64}`)
      .digest("base64url");
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: `${payloadB64}.${sig}` }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("rejects when bound course is not found", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "missing-course", uploaderUserId: "u-owner" });
    mocks.findCourse.mockResolvedValue(null);
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(403);
    expect(mocks.getBunnyVideoStatus).not.toHaveBeenCalled();
  });

  it("returns generic error when Bunny status lookup fails", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.getBunnyVideoStatus.mockRejectedValue(new Error("bunny secret detail"));
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ status: "error" });
  });

  it("returns finished status for authorized bound request", async () => {
    const token = signBunnyStatusToken({ videoId: "vid-1", courseId: "c1", uploaderUserId: "u-owner" });
    mocks.getBunnyVideoStatus.mockResolvedValue("finished");
    const res = await statusPost(makeStatusReq({ videoId: "vid-1", uploadToken: token }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: "finished" });
    expect(mocks.getBunnyVideoStatus).toHaveBeenCalledWith("vid-1");
  });
});

describe("POST /api/course-files/upload (bunny video)", () => {
  it("returns bunnyVideoId and a valid status token for authorized owner", async () => {
    const form = new FormData();
    form.set("courseId", "course-1");
    form.set("purpose", "video");
    form.set("file", new File([new Uint8Array([1, 2, 3])], "lesson.mp4", { type: "video/mp4" }));
    const req = new NextRequest("http://localhost/api/course-files/upload", { method: "POST", body: form });
    const res = await uploadPost(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.bunnyVideoId).toBe("vid-123");
    expect(body.type).toBe("bunny");
    expect(typeof body.uploadToken).toBe("string");
    const verified = verifyBunnyStatusToken(body.uploadToken);
    expect(verified.ok).toBe(true);
    if (verified.ok) {
      expect(verified.payload).toMatchObject({ vid: "vid-123", cid: "course-1", uid: "u-owner", purpose: "bunny_status" });
    }
  });

  it("does not issue upload token when Bunny upload fails", async () => {
    mocks.uploadVideoToBunny.mockRejectedValue(new Error("upload failed"));
    const form = new FormData();
    form.set("courseId", "course-1");
    form.set("purpose", "video");
    form.set("file", new File([new Uint8Array([1, 2, 3])], "lesson.mp4", { type: "video/mp4" }));
    const req = new NextRequest("http://localhost/api/course-files/upload", { method: "POST", body: form });
    const res = await uploadPost(req);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ error: "INTERNAL_ERROR" });
    expect(body.uploadToken).toBeUndefined();
  });
});
