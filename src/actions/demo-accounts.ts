"use server";

import { db } from "@/lib/db";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getUserWithRoles, can } from "@/lib/authorization";
import { hashPassword, verifyPassword } from "@better-auth/utils/password";
import {
  DEMO_ACCOUNT_EMAILS,
  getDemoAccountPassword,
  isDemoAccountEmail,
} from "@/lib/demo-accounts";
import { assertDevelopmentEnvironment } from "@/lib/dev-access";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";

export interface DemoAccountStatus {
  email: string;
  name: string | null;
  username: string | null;
  userId: string | null;
  roles: string[];
  exists: boolean;
  hasCredential: boolean;
  /** Whether DEMO_ACCOUNT_PASSWORD is configured. Never exposes the value. */
  passwordConfigured: boolean;
  passwordMatches: boolean;
  error: string | null;
}

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id };
}

async function statusFor(
  email: string,
  configuredPassword: string | null
): Promise<DemoAccountStatus> {
  const user = await db.user.findUnique({
    where: { email },
    include: {
      accounts: true,
      roleAssignments: { where: { revokedAt: null }, select: { role: true } },
    },
  });

  if (!user) {
    return {
      email, name: null, username: null, userId: null, roles: [],
      exists: false, hasCredential: false,
      passwordConfigured: configuredPassword !== null,
      passwordMatches: false,
      error: configuredPassword ? "USER_MISSING" : "PASSWORD_NOT_CONFIGURED",
    };
  }

  const credential = user.accounts.find((a) => a.providerId === "credential");
  const base = {
    email,
    name: user.name,
    username: user.username,
    userId: user.id,
    roles: user.roleAssignments.map((r) => r.role),
    exists: true,
  };

  if (!configuredPassword) {
    return {
      ...base,
      hasCredential: Boolean(credential?.password),
      passwordConfigured: false,
      passwordMatches: false,
      error: "PASSWORD_NOT_CONFIGURED",
    };
  }

  if (!credential?.password) {
    return {
      ...base,
      hasCredential: false,
      passwordConfigured: true,
      passwordMatches: false,
      error: "NO_CREDENTIAL_ACCOUNT",
    };
  }

  let passwordMatches = false;
  let error: string | null = null;
  try {
    passwordMatches = await verifyPassword(credential.password, configuredPassword);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  return {
    ...base,
    hasCredential: true,
    passwordConfigured: true,
    passwordMatches,
    error,
  };
}

export async function verifyDemoAccounts(): Promise<DemoAccountStatus[]> {
  assertDevelopmentEnvironment();
  await requireSuperAdminSession();
  const configuredPassword = getDemoAccountPassword();
  const statuses: DemoAccountStatus[] = [];
  for (const email of DEMO_ACCOUNT_EMAILS) {
    statuses.push(await statusFor(email, configuredPassword));
  }
  return statuses;
}

export async function repairDemoAccount(email: string): Promise<DemoAccountStatus> {
  assertDevelopmentEnvironment();
  const { userId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`demoRepair:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many actions. Please wait.");

  if (!isDemoAccountEmail(email)) {
    throw new Error("NOT_FOUND: Not a documented demo account");
  }

  const configuredPassword = getDemoAccountPassword();
  if (!configuredPassword) {
    throw new Error(
      "PASSWORD_NOT_CONFIGURED: DEMO_ACCOUNT_PASSWORD is not configured. Set it locally to repair demo accounts."
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    include: { accounts: true },
  });
  if (!user) throw new Error("NOT_FOUND: User not found");

  const hashedPassword = await hashPassword(configuredPassword);
  const credential = user.accounts.find((a) => a.providerId === "credential");
  if (credential) {
    await db.account.update({
      where: { id: credential.id },
      data: { password: hashedPassword },
    });
  } else {
    await db.account.create({
      data: {
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: hashedPassword,
      },
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "demo.password.repair",
    targetType: "User",
    targetId: user.id,
    details: { email, reason: "reset to configured demo password" },
  });

  return statusFor(email, configuredPassword);
}
