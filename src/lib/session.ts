import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/**
 * Server Actions must derive the acting identity from the Better Auth session.
 * Helpers in this module are intentionally kept out of "use server" modules so
 * they cannot be invoked as Server Actions themselves.
 */
export async function requireSessionUser(): Promise<{ userId: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return { userId: session.user.id };
}

/**
 * Validates a caller-supplied actor against the authenticated session. The
 * returned id is always the session id, never the supplied value.
 */
export async function requireSessionActor(actorUserId: string): Promise<string> {
  const { userId } = await requireSessionUser();
  if (userId !== actorUserId) {
    throw new Error("FORBIDDEN: Actor does not match session");
  }
  return userId;
}
