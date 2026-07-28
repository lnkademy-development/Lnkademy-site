"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { getAuditLogs, getDistinctActions } from "@/lib/services/audit";

async function requireAuditSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

export async function queryAuditLogs(filters: {
  actorUserId?: string;
  action?: string;
  actionPrefix?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  await requireAuditSession();

  const { actorUserId, action, actionPrefix, startDate, endDate, page = 1, pageSize = 30 } = filters;

  const result = await getAuditLogs({
    actorUserId,
    action,
    actionPrefix,
    startDate: startDate ? new Date(startDate) : undefined,
    endDate: endDate ? new Date(endDate + "T23:59:59.999Z") : undefined,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });

  return result;
}

export async function getAuditActions() {
  await requireAuditSession();
  return getDistinctActions();
}
