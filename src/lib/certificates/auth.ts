import { can, getUserWithRoles } from "@/lib/authorization";
import { requireSessionUser } from "@/lib/session";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

/**
 * Admin gate for certificate PDF regeneration. This is a plain library helper,
 * not a Server Action, so every exported action must call it explicitly.
 */
export async function requireCertificateAdminSession() {
  const { userId } = await requireSessionUser();
  const user = await getUserWithRoles(userId);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  const hasRegenerationPermission = can(user, "certificate.pdf.regenerate");
  // SUPER_ADMIN is global regardless of assignment scope; admin.audit.view is SUPER_ADMIN-only.
  if (!hasRegenerationPermission && !can(user, "admin.audit.view")) {
    throw new Error("FORBIDDEN: Certificate regeneration permission required");
  }
  const { allowed } = await checkRateLimit(
    `certificateRegenerate:${userId}`,
    RATE_LIMITS.ADMIN_ACTION,
  );
  if (!allowed) throw new Error("RATE_LIMITED: Too many regeneration requests");
  return { userId, user };
}
