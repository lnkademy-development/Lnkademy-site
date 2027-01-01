import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { can, getUserWithRoles } from "@/lib/authorization";

/**
 * The /dev pages, the /api/dev-* endpoints and the verify-* server actions exist to
 * check features by hand. None of them is part of the product.
 *
 * They are guarded here, centrally, because guarding the pages alone would not be
 * enough: a page is only a shell, and the server actions behind it are public POST
 * endpoints that anyone can call without ever loading the page.
 *
 * The rule is the same everywhere: unreachable in production whatever the session,
 * and an admin session required even in development.
 */
export function devToolsDisabled(): boolean {
  return process.env.NODE_ENV === "production";
}

async function currentDevAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  const user = await getUserWithRoles(session.user.id);
  if (!user) return null;
  return can(user, "admin.users.manage") ? user : null;
}

/** For server components and layouts: 404 in production, 404 unless an admin is signed in. */
export async function requireDevAdmin(): Promise<void> {
  if (devToolsDisabled()) notFound();
  if (!(await currentDevAdmin())) notFound();
}

/** For server actions: the same rule, thrown instead of rendered. */
export async function assertDevAdminAction(): Promise<void> {
  if (devToolsDisabled()) {
    throw new Error("NOT_FOUND: development tools are disabled in production");
  }
  if (!(await currentDevAdmin())) {
    throw new Error("FORBIDDEN: development tools require an admin session");
  }
}

/** For route handlers: the response form of the same rule. */
export async function devApiDenied(): Promise<NextResponse | null> {
  if (devToolsDisabled()) return new NextResponse("Not Found", { status: 404 });
  if (!(await currentDevAdmin())) return new NextResponse("Not Found", { status: 404 });
  return null;
}

/**
 * For the verification actions that write against hardcoded user ids. Those ids
 * identify one particular seeded database and mean nothing anywhere else, so those
 * actions are refused outright rather than merely gated: they must not be reachable
 * at all. Re-enabling one means taking the user id from the session instead.
 */
export function refuseHardcodedUserAction(name: string): never {
  throw new Error(
    `FORBIDDEN: ${name} writes against hardcoded user ids and is disabled. ` +
      `Take the user id from the session instead of a constant.`,
  );
}
