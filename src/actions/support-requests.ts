"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotifications } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const CATEGORIES = ["payment", "course_content", "technical_bug", "account", "other"] as const;
type SupportCategory = (typeof CATEGORIES)[number];

// ─── Auth helpers ────────────────────────────────────────

async function requireUserSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.sitePages.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Public: submit a support request ────────────────────

export async function submitSupportRequest(input: {
  category: string;
  description: string;
  attachmentUrl?: string;
  attachmentName?: string;
  pageContext?: string;
}): Promise<{ ok: true; id: string }> {
  const { category, description, attachmentUrl, attachmentName, pageContext } = input;

  if (!CATEGORIES.includes(category as SupportCategory)) {
    throw new Error("VALIDATION_FAILED: Invalid category");
  }
  if (!description.trim() || description.length > 5000) {
    throw new Error("VALIDATION_FAILED: Description must be 1–5000 characters");
  }

  const userId = await requireUserSession();

  const rl = await checkRateLimit(
    `support-submit:${userId ?? "anon"}`,
    RATE_LIMITS.FORM_SUBMIT
  );
  if (!rl.allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const request = await db.supportRequest.create({
    data: {
      userId: userId ?? null,
      category,
      description: description.trim(),
      attachmentUrl: attachmentUrl ?? null,
      attachmentName: attachmentName ?? null,
      pageContext: pageContext ?? null,
    },
  });

  await createAuditLog({
    actorUserId: userId ?? "anonymous",
    action: "support.submit",
    targetType: "SupportRequest",
    targetId: request.id,
    details: { category, hasAttachment: !!attachmentUrl },
  });

  // Notify all admins
  const adminUsers = await db.roleAssignment.findMany({
    where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, revokedAt: null },
    select: { userId: true },
  });
  const adminIds = [...new Set(adminUsers.map((a) => a.userId))];

  if (adminIds.length > 0) {
    await createNotifications({
      type: "support_request_submitted",
      title: "New Support Request",
      body: `A user submitted a ${category.replace(/_/g, " ")} support request.`,
      link: "/dashboard/admin/support-requests",
      userIds: adminIds,
    });
  }

  return { ok: true, id: request.id };
}

// ─── Admin: list support requests ────────────────────────

export type SupportRequestRecord = {
  id: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  category: string;
  description: string;
  attachmentUrl: string | null;
  attachmentName: string | null;
  pageContext: string | null;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  adminNotes: string | null;
  createdAt: Date;
};

export async function listSupportRequests(status?: string): Promise<SupportRequestRecord[]> {
  await requireAdminSession();

  const where = status && status !== "ALL" ? { status: status as "OPEN" | "IN_PROGRESS" | "RESOLVED" } : {};

  const requests = await db.supportRequest.findMany({
    where,
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
  });

  return requests.map((r) => ({
    id: r.id,
    userId: r.userId,
    userName: r.user?.name ?? null,
    userEmail: r.user?.email ?? null,
    category: r.category,
    description: r.description,
    attachmentUrl: r.attachmentUrl,
    attachmentName: r.attachmentName,
    pageContext: r.pageContext,
    status: r.status,
    adminNotes: r.adminNotes,
    createdAt: r.createdAt,
  }));
}

// ─── Admin: update status + notify submitter ─────────────

export async function updateSupportRequestStatus(
  requestId: string,
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED",
  adminNotes?: string
): Promise<void> {
  const { userId: adminId } = await requireAdminSession();

  const request = await db.supportRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Support request not found");

  await db.supportRequest.update({
    where: { id: requestId },
    data: {
      status,
      adminNotes: adminNotes ?? request.adminNotes,
      resolvedById: status === "RESOLVED" ? adminId : request.resolvedById,
    },
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "support.status.update",
    targetType: "SupportRequest",
    targetId: requestId,
    details: { from: request.status, to: status },
  });

  // Notify the submitter
  if (request.userId) {
    const statusLabels: Record<string, string> = {
      OPEN: "Open",
      IN_PROGRESS: "In Progress",
      RESOLVED: "Resolved",
    };
    await createNotifications({
      type: "support_request_status_changed",
      title: "Support Request Update",
      body: `Your support request has been marked as "${statusLabels[status]}".`,
      link: "/support",
      userIds: [request.userId],
    });
  }
}

// ─── Admin: get single request ───────────────────────────

export async function getSupportRequest(requestId: string) {
  await requireAdminSession();

  const request = await db.supportRequest.findUnique({
    where: { id: requestId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!request) throw new Error("NOT_FOUND: Support request not found");
  return request;
}

// ─── Admin: get counts for sidebar badge ─────────────────

export async function getOpenSupportRequestCount(): Promise<number> {
  await requireAdminSession();
  return db.supportRequest.count({ where: { status: "OPEN" } });
}
