import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import {
  assertAdminBootstrapEnvironment,
  assertDemoPasswordResetEnvironment,
  assertDevelopmentSeedEnvironment,
  assertLocalDatabaseUrl,
  assertPlatformAccountBootstrapEnvironment,
  assertStrongPassword,
  assertVolunteerSeedEnvironment,
  isLocalDatabaseUrl,
  SeedSafetyError,
} from "@/lib/seed-guards";
import {
  getDemoAccountPassword,
  getDemoAccountPasswords,
  toDemoAccountSummary,
} from "@/lib/demo-accounts";
import { bootstrapPlatformAccount } from "@/lib/services/platform-account";
import { seedProductionCore } from "../prisma/seed-production";

const LOCAL_URL = "postgresql://postgres:secret@localhost:5433/lnkademy?schema=public";
const REMOTE_URL = "postgresql://user:secret@db.example.com:5432/lnkademy?schema=public";

function createMockPrisma(
  platformUser: { id: string; isSystem: boolean } | null = {
    id: "platform-user",
    isSystem: true,
  }
) {
  return {
    user: {
      findUnique: vi.fn(async () => platformUser),
      create: vi.fn(
        async (_args: { data: Record<string, unknown> }) => ({
          id: "created-platform-user",
        })
      ),
    },
    wallet: {
      findUnique: vi.fn(
        async (): Promise<{ id: string } | null> => ({ id: "platform-wallet" })
      ),
      create: vi.fn(async () => ({})),
    },
    platformSetting: { upsert: vi.fn(async () => ({})) },
    featureFlag: { upsert: vi.fn(async () => ({})) },
    paymentMethodConfig: { upsert: vi.fn(async () => ({})) },
    category: { upsert: vi.fn(async () => ({})) },
    instructorBadge: { upsert: vi.fn(async () => ({})) },
    certificateTemplate: { upsert: vi.fn(async () => ({})) },
    homepageLayoutConfig: { upsert: vi.fn(async () => ({})) },
    sponsoredPlacementRate: { upsert: vi.fn(async () => ({})) },
    commissionRule: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => ({})),
    },
    promoCodePricingSetting: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => ({})),
    },
    promoCodeValidityTier: {
      findFirst: vi.fn(async () => null),
      create: vi.fn(async () => ({})),
    },
  };
}

describe("production-safe seed", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("creates no users, credential accounts, or role assignments", async () => {
    const prisma = createMockPrisma();
    await seedProductionCore(prisma as unknown as PrismaClient, {
      actorUserId: "existing-admin",
    });

    expect(prisma.user.create).not.toHaveBeenCalled();
    // The production seed module has no account/role-assignment surface at all.
    expect((prisma as Record<string, unknown>).account).toBeUndefined();
    expect((prisma as Record<string, unknown>).roleAssignment).toBeUndefined();
    // Platform initialization still runs.
    expect(prisma.platformSetting.upsert).toHaveBeenCalled();
    expect(prisma.featureFlag.upsert).toHaveBeenCalled();
  });

  it("never reads or creates users even with the legacy platform opt-in enabled", async () => {
    // Build the legacy name from fragments so this guard test does not itself
    // reintroduce a removed configuration literal.
    vi.stubEnv(["ALLOW_PLATFORM_ACCOUNT", "_BOOTSTRAP"].join(""), "true");
    const prisma = createMockPrisma(null);

    await seedProductionCore(prisma as unknown as PrismaClient, {
      actorUserId: null,
    });

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.wallet.findUnique).not.toHaveBeenCalled();
    expect(prisma.wallet.create).not.toHaveBeenCalled();
    // No actor means actor-attributed initialization is skipped.
    expect(prisma.platformSetting.upsert).not.toHaveBeenCalled();
  });

  it("keeps the production seed entrypoint free of platform-account creation", () => {
    const entrypoint = fs.readFileSync(
      path.join(process.cwd(), "prisma/seed.production.ts"),
      "utf8"
    );
    expect(entrypoint).not.toContain(
      ["ALLOW_PLATFORM_ACCOUNT", "_BOOTSTRAP"].join("")
    );
    expect(entrypoint).not.toContain("allowPlatformUserCreate");
    expect(entrypoint).not.toContain("platform@lnkademy.com");
  });
});

describe("explicit platform account bootstrap", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("requires explicit operator opt-in and a database URL", () => {
    expect(() => assertPlatformAccountBootstrapEnvironment({})).toThrow(
      /PLATFORM_ACCOUNT_BOOTSTRAP/
    );
    expect(() =>
      assertPlatformAccountBootstrapEnvironment({
        PLATFORM_ACCOUNT_BOOTSTRAP: "true",
      })
    ).toThrow(/DATABASE_URL/);
    expect(() =>
      assertPlatformAccountBootstrapEnvironment({
        PLATFORM_ACCOUNT_BOOTSTRAP: "true",
        DATABASE_URL: LOCAL_URL,
      })
    ).not.toThrow();
  });

  it("creates a system-owned account with no credential or role, and is idempotent", async () => {
    const prisma = createMockPrisma(null);
    prisma.wallet.findUnique.mockResolvedValue(null);

    const first = await bootstrapPlatformAccount(
      prisma as unknown as PrismaClient
    );

    expect(first).toEqual({
      userId: "created-platform-user",
      userCreated: true,
      walletCreated: true,
    });
    const createArg = prisma.user.create.mock.calls[0][0];
    expect(createArg.data.isSystem).toBe(true);
    expect(createArg.data).not.toHaveProperty("password");
    expect((prisma as Record<string, unknown>).account).toBeUndefined();
    expect((prisma as Record<string, unknown>).roleAssignment).toBeUndefined();

    // Second run finds the same user/wallet and creates nothing new.
    prisma.user.findUnique.mockResolvedValue({
      id: "created-platform-user",
      isSystem: true,
    });
    prisma.wallet.findUnique.mockResolvedValue({ id: "platform-wallet" });

    const second = await bootstrapPlatformAccount(
      prisma as unknown as PrismaClient
    );

    expect(second).toEqual({
      userId: "created-platform-user",
      userCreated: false,
      walletCreated: false,
    });
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    expect(prisma.wallet.create).toHaveBeenCalledTimes(1);
  });

  it("refuses to reuse an existing non-system account", async () => {
    const prisma = createMockPrisma({ id: "someone", isSystem: false });

    await expect(
      bootstrapPlatformAccount(prisma as unknown as PrismaClient)
    ).rejects.toThrow(/not marked as a system account/);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("is not wired into the seed or deployment entrypoints", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8")
    ) as { scripts: Record<string, string>; prisma?: { seed?: string } };

    expect(pkg.scripts["db:seed"]).toBe("tsx prisma/seed.production.ts");
    expect(pkg.prisma?.seed).toBe("tsx prisma/seed.production.ts");
    expect(pkg.scripts["db:seed"]).not.toContain("bootstrap-platform-account");
    expect(pkg.scripts["db:migrate:prod"]).not.toContain(
      "bootstrap-platform-account"
    );
    expect(pkg.scripts["db:migrate:prod"]).not.toContain("platform-account");
  });
});

describe("development seed environment guards", () => {
  it("refuses NODE_ENV=production", () => {
    expect(() =>
      assertDevelopmentSeedEnvironment({
        NODE_ENV: "production",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: LOCAL_URL,
      })
    ).toThrow(SeedSafetyError);
  });

  it("refuses VERCEL_ENV=production", () => {
    expect(() =>
      assertDevelopmentSeedEnvironment({
        VERCEL_ENV: "production",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: LOCAL_URL,
      })
    ).toThrow(/production environment/);
  });

  it("requires explicit ALLOW_DEV_SEED opt-in", () => {
    expect(() =>
      assertDevelopmentSeedEnvironment({
        NODE_ENV: "development",
        DATABASE_URL: LOCAL_URL,
      })
    ).toThrow(/ALLOW_DEV_SEED/);
  });

  it("refuses non-local database URLs and missing configuration", () => {
    expect(isLocalDatabaseUrl(REMOTE_URL)).toBe(false);
    expect(isLocalDatabaseUrl(LOCAL_URL)).toBe(true);
    expect(isLocalDatabaseUrl(undefined)).toBe(false);

    expect(() => assertLocalDatabaseUrl(REMOTE_URL)).toThrow(/non-local/);
    expect(() =>
      assertDevelopmentSeedEnvironment({
        NODE_ENV: "development",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: REMOTE_URL,
      })
    ).toThrow(/non-local/);
    expect(() =>
      assertDevelopmentSeedEnvironment({
        NODE_ENV: "development",
        ALLOW_DEV_SEED: "true",
      })
    ).toThrow(/non-local/);
  });
});

describe("standalone utility guards", () => {
  it("reset-demo-passwords refuses production/remote execution", () => {
    expect(() =>
      assertDemoPasswordResetEnvironment({
        NODE_ENV: "production",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: LOCAL_URL,
      })
    ).toThrow(/production environment/);

    expect(() =>
      assertDemoPasswordResetEnvironment({
        NODE_ENV: "development",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: REMOTE_URL,
      })
    ).toThrow(/non-local/);
  });

  it("volunteer seed refuses production/remote execution", () => {
    expect(() =>
      assertVolunteerSeedEnvironment({
        NODE_ENV: "production",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: LOCAL_URL,
      })
    ).toThrow(/production environment/);
    expect(() =>
      assertVolunteerSeedEnvironment({
        NODE_ENV: "development",
        ALLOW_DEV_SEED: "true",
        DATABASE_URL: REMOTE_URL,
      })
    ).toThrow(/non-local/);
  });

  it("admin bootstrap refuses execution without explicit opt-in (even in production)", () => {
    expect(() => assertAdminBootstrapEnvironment({ NODE_ENV: "production" })).toThrow(
      /ALLOW_ADMIN_BOOTSTRAP/
    );
    expect(() =>
      assertAdminBootstrapEnvironment({
        NODE_ENV: "production",
        ALLOW_ADMIN_BOOTSTRAP: "true",
      })
    ).not.toThrow();
  });

  it("admin bootstrap refuses missing or weak temporary passwords", () => {
    expect(() => assertStrongPassword(undefined)).toThrow(/required/);
    expect(() => assertStrongPassword("Short1!")).toThrow(/at least/);
    expect(() => assertStrongPassword("alllowercaseonly")).toThrow(/three of/);
    expect(() => assertStrongPassword("Correct-Horse1Battery")).not.toThrow();
  });
});

describe("demo-account configuration has no fallback", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null when DEMO_ACCOUNT_PASSWORD is unset or blank", () => {
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "");
    expect(getDemoAccountPassword()).toBeNull();
    expect(getDemoAccountPasswords()).toEqual({});
  });

  it("uses only the configured password when present", () => {
    vi.stubEnv("DEMO_ACCOUNT_PASSWORD", "configured-dev-password");
    expect(getDemoAccountPassword()).toBe("configured-dev-password");
    const passwords = getDemoAccountPasswords();
    expect(Object.keys(passwords).length).toBeGreaterThan(0);
    expect(new Set(Object.values(passwords))).toEqual(
      new Set(["configured-dev-password"])
    );
  });

  it("exposes a password-free summary shape for admin listings", () => {
    const summary = toDemoAccountSummary({
      id: "u1",
      email: "admin@lnkademy.com",
      name: "Admin",
      roleAssignments: [{ role: "ADMIN", scopeType: "GLOBAL" }],
    });
    expect(summary).toEqual({
      id: "u1",
      email: "admin@lnkademy.com",
      name: "Admin",
      roles: ["ADMIN"],
      scopeTypes: ["GLOBAL"],
    });
    expect(summary).not.toHaveProperty("password");
    expect(summary).not.toHaveProperty("documentedPassword");
  });
});

describe("source-level credential and wiring checks", () => {
  // Build the detection pattern from fragments so this test file does not
  // itself contain the credential literals it guards against.
  const forbiddenValues = [
    ["Admin", "123!"],
    ["Instructor", "123!"],
    ["Student", "123!"],
    ["Hov", "123!"],
    ["Chead", "123!"],
    ["Vice", "123!"],
    ["Vol", "123!"],
    ["Vol2", "123!"],
    ["Test", "123!"],
    ["Demo", "123!"],
    ["seed-api-shared", "-secret"],
  ].map(([prefix, suffix]) => `${prefix}${suffix}`);
  const forbidden = new RegExp(
    forbiddenValues
      .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")
  );

  const scannedFiles = [
    "prisma/seed.ts",
    "prisma/seed.dev.ts",
    "prisma/seed.production.ts",
    "prisma/seed-production.ts",
    "prisma/seed-volunteers.ts",
    "scripts/create-admin.ts",
    "scripts/reset-demo-passwords.ts",
    "src/lib/demo-accounts.ts",
    "src/actions/demo-accounts.ts",
    "src/actions/super-admin.ts",
  ];

  for (const file of scannedFiles) {
    it(`contains no hardcoded demo/admin credentials: ${file}`, () => {
      const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(forbidden);
    });
  }

  it("dev seed, volunteer seed, and demo reset invoke their guards before DB clients", () => {
    const checks: [string, string][] = [
      ["prisma/seed.dev.ts", "assertDevelopmentSeedEnvironment(process.env)"],
      ["prisma/seed-volunteers.ts", "assertVolunteerSeedEnvironment(process.env)"],
      ["scripts/reset-demo-passwords.ts", "assertDemoPasswordResetEnvironment(process.env)"],
    ];
    for (const [file, guard] of checks) {
      const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      const guardAt = source.indexOf(guard);
      expect(guardAt, `${file} must invoke ${guard}`).toBeGreaterThan(-1);
      expect(guardAt, `${file} must guard before constructing a DB client`).toBeLessThan(
        source.indexOf("new PrismaClient")
      );
    }
  });

  it("the configured Prisma seed is production-safe", () => {
    const config = fs.readFileSync(path.join(process.cwd(), "prisma.config.ts"), "utf8");
    expect(config).toContain("prisma/seed.production.ts");
    expect(config).not.toContain("prisma/seed.dev.ts");
    expect(config).not.toContain('seed: "tsx prisma/seed.ts"');
  });
});
