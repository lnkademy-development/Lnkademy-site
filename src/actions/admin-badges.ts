"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { setSetting, getNumberSetting } from "@/lib/services/settings";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { DEFAULT_BADGE_WEIGHT } from "@/lib/services/badges";
import { badgeSchema } from "@/lib/validations/badges";
import type { BadgeMetric } from "@prisma/client";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.badges.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

export async function listInstructorBadges() {
  await requireAdminSession();
  const badges = await db.instructorBadge.findMany({
    orderBy: [{ sortOrder: "asc" }, { key: "asc" }],
    include: { _count: { select: { awards: true } } },
  });
  return badges.map((b) => ({
    id: b.id,
    key: b.key,
    title: b.title,
    description: b.description,
    metric: b.metric,
    threshold: Number(b.threshold),
    points: b.points,
    icon: b.icon,
    enabled: b.enabled,
    sortOrder: b.sortOrder,
    awardCount: b._count.awards,
  }));
}

export async function createInstructorBadge(input: {
  key: string;
  title: string;
  description?: string;
  metric: BadgeMetric;
  threshold: number;
  points: number;
  icon?: string;
  sortOrder?: number;
}) {
  const { userId } = await requireAdminSession();
  const parsed = badgeSchema.parse(input);

  const existing = await db.instructorBadge.findUnique({ where: { key: parsed.key } });
  if (existing) throw new Error("CONFLICT: Badge key already exists");

  const badge = await db.instructorBadge.create({
    data: {
      key: parsed.key,
      title: parsed.title,
      description: parsed.description ?? "",
      metric: parsed.metric,
      threshold: parsed.threshold,
      points: parsed.points,
      icon: parsed.icon ?? "Award",
      sortOrder: parsed.sortOrder ?? 0,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "badge.create",
    targetType: "InstructorBadge",
    targetId: badge.id,
    details: { key: badge.key, metric: badge.metric, threshold: badge.threshold, points: badge.points },
  });

  return badge;
}

export async function updateInstructorBadge(
  id: string,
  input: {
    title?: string;
    description?: string;
    metric?: BadgeMetric;
    threshold?: number;
    points?: number;
    icon?: string;
    enabled?: boolean;
    sortOrder?: number;
  }
) {
  const { userId } = await requireAdminSession();
  const badge = await db.instructorBadge.findUnique({ where: { id } });
  if (!badge) throw new Error("NOT_FOUND: Badge not found");

  const updated = await db.instructorBadge.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description || "" } : {}),
      ...(input.metric !== undefined ? { metric: input.metric } : {}),
      ...(input.threshold !== undefined ? { threshold: input.threshold } : {}),
      ...(input.points !== undefined ? { points: input.points } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "badge.update",
    targetType: "InstructorBadge",
    targetId: updated.id,
    details: { key: updated.key, changes: input },
  });

  return updated;
}

export async function deleteInstructorBadge(id: string) {
  const { userId } = await requireAdminSession();
  const badge = await db.instructorBadge.findUnique({ where: { id } });
  if (!badge) throw new Error("NOT_FOUND: Badge not found");

  await db.instructorBadge.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "badge.delete",
    targetType: "InstructorBadge",
    targetId: id,
    details: { key: badge.key },
  });

  return { deleted: true };
}

export async function recomputeAllInstructorBadges() {
  const { userId } = await requireAdminSession();

  const instructors = await db.user.findMany({
    where: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
    select: { id: true },
  });

  const results = await Promise.all(
    instructors.map(async (u) => {
      try {
        const r = await recomputeInstructorBadges(u.id);
        return { instructorId: u.id, newlyAwarded: r.newlyAwarded, points: r.points };
      } catch (e) {
        return { instructorId: u.id, newlyAwarded: 0, points: 0, error: String(e) };
      }
    })
  );

  await createAuditLog({
    actorUserId: userId,
    action: "badge.recomputeAll",
    targetType: "InstructorBadge",
    targetId: "all",
    details: { instructorCount: instructors.length, results },
  });

  const totalAwards = results.reduce((s, r) => s + r.newlyAwarded, 0);
  return { instructorsProcessed: results.length, newlyAwarded: totalAwards, results };
}

export async function getBadgeWeight() {
  await requireAdminSession();
  return { weight: await getNumberSetting("instructor_badge_weight", DEFAULT_BADGE_WEIGHT) };
}

export async function updateBadgeWeight(weight: number) {
  const { userId } = await requireAdminSession();
  if (!Number.isFinite(weight) || weight < 0 || weight > 0.5) {
    throw new Error("INVALID_WEIGHT: Weight must be between 0 and 0.5");
  }
  await setSetting(
    "instructor_badge_weight",
    weight,
    "NUMBER",
    "Weight (0-1) of instructor badge standing inside the Phase 11 recommendation composite score",
    userId
  );
  await createAuditLog({
    actorUserId: userId,
    action: "badge.weight.update",
    targetType: "PlatformSetting",
    targetId: "instructor_badge_weight",
    details: { weight },
  });
  return { weight };
}
