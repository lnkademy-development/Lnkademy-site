import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  E2E_ENV,
  requireEnv,
} from "../scripts/peer-verification/credentials.mjs";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("E2E credential helper", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed when a required credential is missing", () => {
    vi.stubEnv("E2E_TEST_MISSING_PASSWORD", "");
    expect(() => requireEnv("E2E_TEST_MISSING_PASSWORD")).toThrow(
      /Missing required environment variable E2E_TEST_MISSING_PASSWORD/
    );
  });

  it("fails closed when a required credential is blank", () => {
    vi.stubEnv("E2E_TEST_BLANK_PASSWORD", "   ");
    expect(() => requireEnv("E2E_TEST_BLANK_PASSWORD")).toThrow(
      /Missing required environment variable/
    );
  });

  it("returns the explicitly configured value", () => {
    vi.stubEnv("E2E_TEST_CONFIGURED_PASSWORD", "configured-e2e-secret");
    expect(requireEnv("E2E_TEST_CONFIGURED_PASSWORD")).toBe(
      "configured-e2e-secret"
    );
  });

  it("uses dedicated environment variables with no shared default", () => {
    expect(E2E_ENV).toEqual({
      adminPassword: "E2E_ADMIN_PASSWORD",
      instructorPassword: "E2E_INSTRUCTOR_PASSWORD",
      studentPassword: "E2E_STUDENT_PASSWORD",
      peerReviewerPassword: "E2E_PEER_REVIEWER_PASSWORD",
    });
  });
});

describe("peer-verification scripts use environment-only credentials", () => {
  const browserScripts = [
    "config-e2e.mjs",
    "diploma-e2e.mjs",
    "peer-e2e.mjs",
    "hub-e2e.mjs",
    "editor-verify.mjs",
  ];

  for (const file of browserScripts) {
    it(`${file} reads credentials through the helper`, () => {
      const source = read(`scripts/peer-verification/${file}`);
      expect(source).toContain('from "./credentials.mjs"');
      expect(source).toContain("requireEnv(E2E_ENV.");
    });
  }

  it("seed-e2e.mts requires the reviewer password from the environment", () => {
    const source = read("scripts/peer-verification/seed-e2e.mts");
    expect(source).toContain("E2E_PEER_REVIEWER_PASSWORD");
    expect(source).toMatch(/if \(!REVIEWER_PASSWORD\)/);
    expect(source).toContain("hashPassword(REVIEWER_PASSWORD)");
  });

  it("apply-verify.mjs generates a throwaway runtime password", () => {
    const source = read("scripts/peer-verification/apply-verify.mjs");
    expect(source).toContain("randomBytes");
    expect(source).toContain("const PASSWORD =");
    expect(source).toContain("fillN(s, \"input\", 3, PASSWORD)");
  });
});

describe("mock partner API hardening", () => {
  const source = read("scripts/mock-partner-api.ts");

  it("requires MOCK_PARTNER_SECRET instead of a default shared secret", () => {
    expect(source).toContain("process.env.MOCK_PARTNER_SECRET");
    expect(source).toMatch(/if \(!configuredSecret\)/);
    expect(source).toContain("const SECRET: string = configuredSecret");
    expect(source).not.toContain(["seed-api-shared", "-secret"].join(""));
  });

  it("never prints the shared secret", () => {
    expect(source).not.toMatch(/secret:\s*\$\{SECRET\}/);
    expect(source).not.toMatch(/MOCK_PARTNER_SECRET.*console\./);
    expect(source).toContain("[mock-partner] listening on");
  });
});

describe("old credential literals are gone from active scripts and docs", () => {
  const fragments: [string, string][] = [
    ["Admin", "123!"],
    ["Instructor", "123!"],
    ["Student", "123!"],
    ["Peer", "123!"],
    ["Apply", "123!"],
    ["Hov", "123!"],
    ["Chead", "123!"],
    ["Vice", "123!"],
    ["Vol", "123!"],
    ["Vol2", "123!"],
    ["Test", "123!"],
    ["Demo", "123!"],
    ["Dodnew", "123!"],
    ["seed-api-shared", "-secret"],
    ["DEMO_ACCOUNT_", "PASSWORDS"],
  ];
  const forbidden = new RegExp(
    fragments
      .map(([prefix, suffix]) =>
        `${prefix}${suffix}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      )
      .join("|"),
    // Case-insensitive: a capitalization change must not bypass the guard.
    "i"
  );

  it("detects legacy credentials regardless of capitalization", () => {
    // Build variants from fragments so this file stores no usable credential
    // literal, and never interpolate them into a failure message.
    const mixedCase = ["dOdNeW", "123!"].join("");
    const upperCase = ["DODNEW", "123!"].join("");
    const lowerCase = ["dodnew", "123!"].join("");

    expect(forbidden.test(mixedCase)).toBe(true);
    expect(forbidden.test(upperCase)).toBe(true);
    expect(forbidden.test(lowerCase)).toBe(true);
  });

  const files = [
    "scripts/peer-verification/config-e2e.mjs",
    "scripts/peer-verification/diploma-e2e.mjs",
    "scripts/peer-verification/peer-e2e.mjs",
    "scripts/peer-verification/hub-e2e.mjs",
    "scripts/peer-verification/editor-verify.mjs",
    "scripts/peer-verification/apply-verify.mjs",
    "scripts/peer-verification/seed-e2e.mts",
    "scripts/mock-partner-api.ts",
    "PROJECT_MAP.md",
    "CHANGELOG.md",
    "TODO.md",
    "ARCHITECTURE_PLAN.md",
    "PRODUCTION_READINESS.md",
    ".env.example",
  ];

  for (const file of files) {
    it(`contains no usable legacy credential: ${file}`, () => {
      expect(read(file)).not.toMatch(forbidden);
    });
  }
});
