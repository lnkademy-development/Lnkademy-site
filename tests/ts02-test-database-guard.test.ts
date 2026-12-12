import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getSafeTestDatabaseUrl } from "./integration/helpers/test-database";

const KEY = "TEST_DATABASE_URL";
let original: string | undefined;

beforeEach(() => {
  original = process.env[KEY];
  delete process.env[KEY];
});

afterEach(() => {
  if (original === undefined) delete process.env[KEY];
  else process.env[KEY] = original;
});

describe("TS-02 integration database safety guard", () => {
  it("skips when TEST_DATABASE_URL is absent", () => {
    expect(getSafeTestDatabaseUrl()).toBeNull();
  });

  it("accepts a loopback database whose name contains 'test'", () => {
    const url = "postgresql://postgres@127.0.0.1:55432/lnkademy_test";
    process.env[KEY] = url;
    expect(getSafeTestDatabaseUrl()).toBe(url);
  });

  it("accepts localhost and IPv6 loopback hosts", () => {
    process.env[KEY] = "postgres://postgres@localhost:5432/my_test_db";
    expect(getSafeTestDatabaseUrl()).toBe(process.env[KEY]);

    process.env[KEY] = "postgresql://postgres@[::1]:5432/lnkademy_test";
    expect(getSafeTestDatabaseUrl()).toBe(process.env[KEY]);
  });

  it("refuses a non-loopback host such as a Neon endpoint", () => {
    process.env[KEY] =
      "postgresql://user:pass@ep-cool-name-123456.eu-central-1.aws.neon.tech/lnkademy_test";
    expect(() => getSafeTestDatabaseUrl()).toThrow(/non-loopback/i);
  });

  it("refuses a loopback database that is not named for testing", () => {
    process.env[KEY] = "postgresql://postgres@127.0.0.1:5432/lnkademy";
    expect(() => getSafeTestDatabaseUrl()).toThrow(/must contain "test"/i);
  });

  it("refuses a non-postgres scheme", () => {
    process.env[KEY] = "mysql://postgres@127.0.0.1:3306/lnkademy_test";
    expect(() => getSafeTestDatabaseUrl()).toThrow(/postgres/);
  });

  it("refuses an unparseable URL", () => {
    process.env[KEY] = "not a url";
    expect(() => getSafeTestDatabaseUrl()).toThrow(/valid URL/);
  });
});
