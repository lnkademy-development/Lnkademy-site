import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const mocks = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@/lib/services/notification", () => ({
  getNotificationTransport: () => ({ send: mocks.send }),
}));

import {
  deliverVerificationEmail,
  shouldSendVerificationEmail,
} from "@/lib/services/verification-email";

describe("invited-admin verification decision", () => {
  // Regression coverage for both values of signup_verification_enabled.
  // Self-service signups are auto-verified when the setting is off, but an
  // invited admin is created directly with emailVerified: false and must still
  // receive a real verification link.
  for (const verificationEnabled of [true, false]) {
    it(`sends to an unverified invited admin when signup_verification_enabled=${verificationEnabled}`, () => {
      expect(
        shouldSendVerificationEmail(verificationEnabled, false)
      ).toBe(true);
    });

    it(`does not resend to an already verified account when signup_verification_enabled=${verificationEnabled}`, () => {
      expect(
        shouldSendVerificationEmail(verificationEnabled, true)
      ).toBe(false);
    });
  }
});

describe("verification email delivery", () => {
  beforeEach(() => {
    mocks.send.mockReset();
    mocks.send.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("delivers a real tokenized link to an unverified invitee", async () => {
    await deliverVerificationEmail({
      user: {
        email: "invited-admin@example.com",
        name: "Invited Admin",
        emailVerified: false,
      },
      url: "https://app.example.com/api/auth/verify-email?token=abc123",
    });

    expect(mocks.send).toHaveBeenCalledTimes(1);
    const message = mocks.send.mock.calls[0][0] as {
      to: string;
      subject: string;
      html: string;
    };
    expect(message.to).toBe("invited-admin@example.com");
    expect(message.subject).toMatch(/verify/i);
    expect(message.html).toContain("token=abc123");
  });

  it("does not fail the invitation when the transport errors", async () => {
    mocks.send.mockRejectedValue(new Error("transport unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      deliverVerificationEmail({
        user: { email: "invited-admin@example.com", emailVerified: false },
        url: "https://app.example.com/verify",
      })
    ).resolves.toBeUndefined();
  });
});

describe("global verification policy is preserved", () => {
  it("auth still requires email verification for password sign-in", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/lib/auth.ts"),
      "utf8"
    );
    expect(source).toContain("requireEmailVerification: true");
    expect(source).toContain("shouldSendVerificationEmail");
    expect(source).not.toContain(
      "if (!verificationEnabled) return;"
    );
  });
});
