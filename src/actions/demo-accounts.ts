"use server";

import { db } from "@/lib/db";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getUserWithRoles, can } from "@/lib/authorization";
import { hashPassword, verifyPassword } from "@better-auth/utils/password";
import { DEMO_ACCOUNT_PASSWORDS } from "@/lib/demo-accounts";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { assertDevAdminAction } from "@/lib/dev-only";

export interface DemoAccountStatus {
  email: string;
  name: string | null;
  username: string | null;
  userId: string | null;
  roles: string[];
  exists: boolean;
  hasCredential: boolean;
  documentedPassword: string | null;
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

async function statusFor(email: string, documentedPassword: string): Promise<DemoAccountStatus> {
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
      exists: false, hasCredential: false, documentedPassword, passwordMatches: false,
      error: "USER_MISSING",
    };
  }
  const credential = user.accounts.find((a) => a.providerId === "credential");
  if (!credential?.password) {
    return {
      email, name: user.name, username: user.username, userId: user.id,
      roles: user.roleAssignments.map((r) => r.role),
      exists: true, hasCredential: false, documentedPassword, passwordMatches: false,
      error: "NO_CREDENTIAL_ACCOUNT",
    };
  }
  let passwordMatches = false;
  let error: string | null = null;
  try {
    passwordMatches = await verifyPassword(credential.password, documentedPassword);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return {
    email, name: user.name, username: user.username, userId: user.id,
    roles: user.roleAssignments.map((r) => r.role),
    exists: true, hasCredential: true, documentedPassword, passwordMatches, error,
  };
}

export async function verifyDemoAccounts(): Promise<DemoAccountStatus[]> {
  await assertDevAdminAction();
  await requireSuperAdminSession();
  const statuses: DemoAccountStatus[] = [];
  for (const [email, password] of Object.entries(DEMO_ACCOUNT_PASSWORDS)) {
    statuses.push(await statusFor(email, password));
  }
  return statuses;
}

export async function repairDemoAccount(email: string): Promise<DemoAccountStatus> {
  await assertDevAdminAction();
  const { userId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`demoRepair:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many actions. Please wait.");

  const documentedPassword = DEMO_ACCOUNT_PASSWORDS[email];
  if (!documentedPassword) throw new Error("NOT_FOUND: Not a documented demo account");

  const user = await db.user.findUnique({
    where: { email },
    include: { accounts: true },
  });
  if (!user) throw new Error("NOT_FOUND: User not found");

  const hashedPassword = await hashPassword(documentedPassword);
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
    details: { email, reason: "reset to documented demo password" },
  });

  return statusFor(email, documentedPassword);
}
