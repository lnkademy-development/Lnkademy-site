import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { can, getUserWithRoles, type Action, type UserWithRoles } from "@/lib/authorization";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

/**
 * Default permission for development verification suites. Admin (and
 * Super Admin) accounts already receive this through the existing role map;
 * no new role or hardcoded account id is introduced here.
 */
export const DEV_VERIFICATION_PERMISSION: Action = "admin.users.manage";

export class DevAccessError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "DevAccessError";
  }
}

/** Development-only code must never execute in a production deployment. */
export function assertDevelopmentEnvironment(): void {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production"
  ) {
    throw new DevAccessError("DEV_ONLY: Not available in production", 403);
  }
}

async function getVerifiedDevSession(): Promise<{
  userId: string;
  user: UserWithRoles;
}> {
  assertDevelopmentEnvironment();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    throw new DevAccessError("UNAUTHORIZED: No session", 401);
  }

  const user = await getUserWithRoles(session.user.id);
  if (!user) {
    throw new DevAccessError("UNAUTHORIZED: User not found", 401);
  }

  return { userId: session.user.id, user };
}

/**
 * Server-side gate for development pages/actions: dev-only + real session +
 * explicit permission. The acting user is always derived from the session;
 * client-supplied user/role/actor values are never accepted.
 */
export async function requireDevAdminSession(
  permissions: Action | readonly Action[] = DEV_VERIFICATION_PERMISSION
): Promise<{ userId: string; user: UserWithRoles }> {
  const access = await getVerifiedDevSession();
  const required: readonly Action[] =
    typeof permissions === "string" ? [permissions] : permissions;
  for (const permission of required) {
    if (!can(access.user, permission)) {
      throw new DevAccessError(`FORBIDDEN: Missing ${permission}`, 403);
    }
  }
  return access;
}

/**
 * Dev-page gate for tooling that supports more than one legitimate role
 * (e.g. admin verification and instructor advertising verification).
 */
export async function requireDevSessionWithAnyPermission(
  permissions: readonly Action[]
): Promise<{ userId: string; user: UserWithRoles }> {
  const access = await getVerifiedDevSession();
  if (!permissions.some((permission) => can(access.user, permission))) {
    throw new DevAccessError("FORBIDDEN: No development permission", 403);
  }
  return access;
}

/**
 * Gate for exported verification actions/routes. `scope` keeps one suite's
 * requests from consuming another suite's rate-limit budget, while the actor
 * remains the session-derived user id.
 */
export async function requireDevActionAccess(
  scope: string,
  permissions: Action | readonly Action[] = DEV_VERIFICATION_PERMISSION
): Promise<{ userId: string; user: UserWithRoles }> {
  const access = await requireDevAdminSession(permissions);

  const { allowed } = await checkRateLimit(
    `devAction:${access.userId}:${scope}`,
    RATE_LIMITS.ADMIN_ACTION
  );
  if (!allowed) {
    throw new DevAccessError(
      "RATE_LIMITED: Too many development verification requests",
      429
    );
  }

  return access;
}
