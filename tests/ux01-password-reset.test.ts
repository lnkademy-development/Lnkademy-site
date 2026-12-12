import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  PASSWORD_RESET_TOKEN_TTL_MINUTES,
  buildPasswordResetUrl,
  deliverPasswordResetEmail,
} from "@/lib/services/password-reset-email";
import {
  ConsoleLogTransport,
  setNotificationTransport,
} from "@/lib/services/notification";
import { RATE_LIMITS } from "@/lib/rate-limit";

const ENV_KEYS = ["NEXT_PUBLIC_APP_URL", "BETTER_AUTH_URL"] as const;
const savedEnv: Record<string, string | undefined> = {};

interface CapturedPayload {
  to: string;
  subject: string;
  html: string;
}

beforeEach(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  delete process.env.NEXT_PUBLIC_APP_URL;
  delete process.env.BETTER_AUTH_URL;
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  vi.restoreAllMocks();
});

describe("UX-01 password reset email", () => {
  it("uses the public app URL, strips trailing slashes, and encodes the token", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com///";

    const url = buildPasswordResetUrl("a/b+c=d e");

    expect(url).toBe(
      "https://app.example.com/reset-password?token=a%2Fb%2Bc%3Dd%20e"
    );
  });

  it("falls back to BETTER_AUTH_URL when no public app URL is configured", () => {
    process.env.BETTER_AUTH_URL = "https://auth.example.com";

    expect(buildPasswordResetUrl("token")).toBe(
      "https://auth.example.com/reset-password?token=token"
    );
  });

  it("defaults to localhost in development", () => {
    expect(buildPasswordResetUrl("token")).toBe(
      "http://localhost:3000/reset-password?token=token"
    );
  });

  it("keeps the email copy in sync with the configured token lifetime", () => {
    expect(PASSWORD_RESET_TOKEN_TTL_MINUTES).toBe(30);
  });

  it("delivers a reset link without exposing the token in logs", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const sent: CapturedPayload[] = [];
    setNotificationTransport({
      async send(payload) {
        sent.push(payload as CapturedPayload);
      },
    });
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const errorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await deliverPasswordResetEmail({
      user: { email: "student@example.com", name: "<script>alert(1)</script>" },
      token: "tok+en/with=chars",
    });

    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("student@example.com");
    expect(sent[0].subject).toMatch(/reset your lnkademy password/i);
    expect(sent[0].html).toContain(
      "https://app.example.com/reset-password?token=tok%2Ben%2Fwith%3Dchars"
    );
    // User-controlled values are HTML-escaped before interpolation.
    expect(sent[0].html).not.toContain("<script>alert(1)</script>");
    expect(sent[0].html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    const combinedLogs = [...logSpy.mock.calls, ...errorSpy.mock.calls]
      .flat()
      .map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry)))
      .join(" ");
    expect(combinedLogs).not.toContain("tok+en/with=chars");
  });

  it("swallows transport failures and never logs the token", async () => {
    const token = "secret-token-that-must-not-leak";
    setNotificationTransport({
      async send() {
        // Simulate a provider error that echoes the request URL.
        throw new Error(`send failed for /reset-password?token=${token}`);
      },
    });
    const errorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    await expect(
      deliverPasswordResetEmail({
        user: { email: "student@example.com", name: "Student" },
        token,
      })
    ).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalled();
    const logged = errorSpy.mock.calls
      .flat()
      .map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry)))
      .join(" ");
    expect(logged).not.toContain(token);
  });

  it("redacts the HTML body in the console transport", async () => {
    const token = "console-token-value";
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await new ConsoleLogTransport().send({
      to: "student@example.com",
      subject: "Reset your password",
      html: `<a href="https://app.example.com/reset-password?token=${token}">Reset</a>`,
    });

    const logged = logSpy.mock.calls
      .flat()
      .map((entry) => (typeof entry === "string" ? entry : JSON.stringify(entry)))
      .join(" ");
    expect(logged).toContain("[redacted]");
    expect(logged).not.toContain(token);
    expect(logged).not.toContain("https://app.example.com/reset-password");
  });
});

describe("UX-01 Better Auth reset configuration", () => {
  const authSource = fs.readFileSync(
    path.join(process.cwd(), "src/lib/auth.ts"),
    "utf8"
  );

  it("configures a 30-minute single-use token lifetime", () => {
    expect(authSource).toContain("resetPasswordTokenExpiresIn: 60 * 30");
  });

  it("revokes existing sessions after a successful reset", () => {
    expect(authSource).toContain("revokeSessionsOnPasswordReset: true");
  });

  it("delivers reset mail through the dedicated password-reset service", () => {
    expect(authSource).toContain("sendResetPassword:");
    expect(authSource).toContain("deliverPasswordResetEmail({ user, token })");
  });

  it("applies IP-keyed rate limits to request and submit endpoints", () => {
    expect(authSource).toContain('"/request-password-reset"');
    expect(authSource).toContain('"/reset-password"');
    expect(RATE_LIMITS.PASSWORD_RESET_REQUEST).toEqual({
      points: 5,
      duration: 900,
    });
    expect(RATE_LIMITS.PASSWORD_RESET_SUBMIT).toEqual({
      points: 10,
      duration: 900,
    });
  });
});
