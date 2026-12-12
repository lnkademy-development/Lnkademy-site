import { describe, expect, it } from "vitest";
import {
  assertProductionEnv,
  isProductionBuildPhase,
  shouldRunBackgroundWorkers,
  validateProductionEnv,
} from "@/lib/env";
import { GET as health } from "@/app/api/health/route";

const VALID_PROD_ENV: NodeJS.ProcessEnv = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "https://app.example.test",
  NEXT_PUBLIC_APP_URL: "https://app.example.test",
};

describe("P0 production environment validation fails closed", () => {
  it("accepts a complete https/32+ config", () => {
    expect(validateProductionEnv(VALID_PROD_ENV)).toEqual({
      ok: true,
      errors: [],
    });
  });

  it("names missing variables without echoing values", () => {
    const { ok, errors } = validateProductionEnv({
      ...VALID_PROD_ENV,
      DATABASE_URL: "",
      BETTER_AUTH_SECRET: "",
    });

    expect(ok).toBe(false);
    expect(errors.join("\n")).toContain("DATABASE_URL");
    expect(errors.join("\n")).toContain("BETTER_AUTH_SECRET");
  });

  it("rejects a short auth secret without leaking it", () => {
    const secret = "too-short";
    const { ok, errors } = validateProductionEnv({
      ...VALID_PROD_ENV,
      BETTER_AUTH_SECRET: secret,
    });

    expect(ok).toBe(false);
    expect(errors.join("\n")).toContain("BETTER_AUTH_SECRET");
    expect(errors.join("\n")).not.toContain(secret);
  });

  it("rejects http origins in production", () => {
    const { ok, errors } = validateProductionEnv({
      ...VALID_PROD_ENV,
      BETTER_AUTH_URL: "http://insecure.example.test",
      NEXT_PUBLIC_APP_URL: "not-a-url",
    });

    expect(ok).toBe(false);
    expect(errors.join("\n")).toContain("BETTER_AUTH_URL");
    expect(errors.join("\n")).toContain("NEXT_PUBLIC_APP_URL");
  });

  it("does not fail development/test boots", () => {
    expect(() => assertProductionEnv({ NODE_ENV: "test" })).not.toThrow();
  });

  it("throws at production boot when config is invalid", () => {
    expect(() =>
      assertProductionEnv({ ...VALID_PROD_ENV, BETTER_AUTH_SECRET: "short" }),
    ).toThrow(/Refusing to start/);
  });

  it("recognizes the Next.js build phase so builds need no runtime secrets", () => {
    expect(
      isProductionBuildPhase({
        NODE_ENV: "production",
        NEXT_PHASE: "phase-production-build",
      }),
    ).toBe(true);
    expect(isProductionBuildPhase({ NODE_ENV: "production" })).toBe(false);
  });
});

describe("RL-02 background workers are opt-in in production", () => {
  it("defaults on outside production and off in production", () => {
    expect(shouldRunBackgroundWorkers({ NODE_ENV: "development" })).toBe(true);
    expect(shouldRunBackgroundWorkers({ NODE_ENV: "test" })).toBe(true);
    expect(shouldRunBackgroundWorkers({ NODE_ENV: "production" })).toBe(false);
  });

  it("honors an explicit RUN_BACKGROUND_WORKERS flag", () => {
    expect(
      shouldRunBackgroundWorkers({
        NODE_ENV: "production",
        RUN_BACKGROUND_WORKERS: "true",
      }),
    ).toBe(true);
    expect(
      shouldRunBackgroundWorkers({
        NODE_ENV: "development",
        RUN_BACKGROUND_WORKERS: "false",
      }),
    ).toBe(false);
  });
});

describe("RL-05/RL-06 health endpoint reveals nothing", () => {
  it("returns only a constant liveness body with no-store", async () => {
    const response = await health();
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toBe(JSON.stringify({ status: "ok" }));
    expect(Object.keys(JSON.parse(body))).toEqual(["status"]);

    for (const forbidden of [
      "database",
      "redis",
      "secret",
      "version",
      "commit",
      "token",
      "host",
      "url",
    ]) {
      expect(body.toLowerCase()).not.toContain(forbidden);
    }
  });
});
