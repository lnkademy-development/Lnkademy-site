import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  resetPassword: vi.fn(),
  findFirst: vi.fn(),
  deleteMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    verification: {
      findFirst: mocks.findFirst,
      deleteMany: mocks.deleteMany,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { resetPassword: mocks.resetPassword } },
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: {
    PASSWORD_RESET_SUBMIT: { points: 10, duration: 900 },
  },
}));

import { POST } from "@/app/api/auth/reset-password/route";

const TOKEN = "test-reset-token-value";
const NEW_PASSWORD = "NewPassword456!";

function makeRequest(
  body: unknown,
  options: { ip?: string; token?: string } = {}
): Request {
  const url = new URL("http://localhost:3000/api/auth/reset-password");
  if (options.token) url.searchParams.set("token", options.token);
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": options.ip ?? "203.0.113.7",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function futureExpiry(): Date {
  return new Date(Date.now() + 60_000);
}

beforeEach(() => {
  mocks.checkRateLimit.mockReset();
  mocks.checkRateLimit.mockResolvedValue({ allowed: true, retryAfterMs: 0 });
  mocks.resetPassword.mockReset();
  mocks.resetPassword.mockResolvedValue(undefined);
  mocks.findFirst.mockReset();
  mocks.findFirst.mockResolvedValue({
    id: "verification-1",
    expiresAt: futureExpiry(),
  });
  mocks.deleteMany.mockReset();
  mocks.deleteMany.mockResolvedValue({ count: 1 });
});

describe("UX-01 reset-password route token validation", () => {
  it("rejects a request without a token before touching the database", async () => {
    const response = await POST(makeRequest({ newPassword: NEW_PASSWORD }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "INVALID_TOKEN",
    });
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("rejects a request without a new password", async () => {
    const response = await POST(makeRequest({ token: TOKEN }));

    expect(response.status).toBe(400);
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("rejects invalid JSON without leaking token material", async () => {
    const response = await POST(makeRequest(`{not json ${TOKEN}`));

    expect(response.status).toBe(400);
    const text = await response.text();
    expect(text).not.toContain(TOKEN);
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("rejects and deletes an expired token instead of consuming it", async () => {
    mocks.findFirst.mockResolvedValue({
      id: "verification-1",
      expiresAt: new Date(Date.now() - 1_000),
    });

    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD })
    );

    expect(response.status).toBe(400);
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { identifier: `reset-password:${TOKEN}` },
    });
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("rejects an unknown token without deleting anything", async () => {
    mocks.findFirst.mockResolvedValue(null);

    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD })
    );

    expect(response.status).toBe(400);
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("delegates a live token to Better Auth exactly once", async () => {
    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: true });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { identifier: `reset-password:${TOKEN}` },
      select: { id: true, expiresAt: true },
    });
    expect(mocks.resetPassword).toHaveBeenCalledTimes(1);
    expect(mocks.resetPassword).toHaveBeenCalledWith({
      body: { token: TOKEN, newPassword: NEW_PASSWORD },
    });
  });

  it("accepts the token from the query string as a fallback", async () => {
    const response = await POST(
      makeRequest({ newPassword: NEW_PASSWORD }, { token: TOKEN })
    );

    expect(response.status).toBe(200);
    expect(mocks.resetPassword).toHaveBeenCalledWith({
      body: { token: TOKEN, newPassword: NEW_PASSWORD },
    });
  });

  it("returns an opaque 400 when Better Auth rejects the reset", async () => {
    mocks.resetPassword.mockRejectedValue(
      new Error(`Invalid password reset token: ${TOKEN}`)
    );

    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD })
    );

    expect(response.status).toBe(400);
    const text = await response.text();
    expect(text).not.toContain(TOKEN);
    expect(text).toContain("INVALID_TOKEN");
  });

  it("rate limits submissions per client IP before any token lookup", async () => {
    mocks.checkRateLimit.mockResolvedValue({
      allowed: false,
      retryAfterMs: 4_500,
    });

    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD }, { ip: "198.51.100.9" })
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("5");
    await expect(response.json()).resolves.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect(mocks.checkRateLimit).toHaveBeenCalledWith(
      "password-reset-submit:198.51.100.9",
      expect.objectContaining({ points: 10, duration: 900 })
    );
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("marks every response as non-cacheable", async () => {
    const response = await POST(
      makeRequest({ token: TOKEN, newPassword: NEW_PASSWORD })
    );

    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
