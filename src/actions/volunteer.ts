"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, hasRole, isScopedTo, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import {
  createCommitteeSchema,
  updateCommitteeSchema,
  deleteCommitteeSchema,
  joinCommitteeSchema,
  approveJoinRequestSchema,
  removeVolunteerSchema,
  createTaskSchema,
  updateTaskSchema,
  deleteTaskSchema,
  updateTaskStatusSchema,
  awardPointsSchema,
  type CreateCommitteeInput,
  type UpdateCommitteeInput,
  type JoinCommitteeInput,
  type ApproveJoinRequestInput,
  type RemoveVolunteerInput,
  type CreateTaskInput,
  type UpdateTaskInput,
  type UpdateTaskStatusInput,
  type AwardPointsInput,
} from "@/lib/validations/volunteer";

// ─── Session Helpers ───────────────────────────────────

async function requireVolunteerSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (
    !hasRole(user, "VOLUNTEER") &&
    !hasRole(user, "COMMITTEE_HEAD") &&
    !hasRole(user, "COMMITTEE_VICE_HEAD") &&
    !hasRole(user, "HEAD_OF_VOLUNTEERS")
  ) {
    throw new Error("FORBIDDEN: Volunteer role required");
  }
  return { userId: session.user.id, user };
}

async function requireHeadSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "committee.create")) throw new Error("FORBIDDEN: Head of Volunteers role required");
  return { userId: session.user.id, user };
}

async function requireCommitteeLeaderSession(committeeId: string) {
  const { userId, user } = await requireVolunteerSession();

  const isAdmin = can(user, "committee.view.all");
  if (isAdmin) return { userId, user };

  const committee = await db.committee.findUnique({ where: { id: committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const isHead = committee.headUserId === userId;
  const isViceHead = committee.viceHeadUserId === userId;
  if (!isHead && !isViceHead) {
    throw new Error("FORBIDDEN: Must be committee head or vice-head");
  }

  return { userId, user };
}

// ─── Committee CRUD ────────────────────────────────────

export async function createCommittee(input: CreateCommitteeInput) {
  const { userId } = await requireHeadSession();
  const parsed = createCommitteeSchema.parse(input);

  const committee = await db.committee.create({
    data: {
      name: parsed.name,
      description: parsed.description,
      headUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "committee.create",
    targetType: "Committee",
    targetId: committee.id,
    details: { name: parsed.name },
  });

  return committee;
}

export async function updateCommittee(input: UpdateCommitteeInput) {
  const { userId, user } = await requireCommitteeLeaderSession(input.id);
  const parsed = updateCommitteeSchema.parse(input);

  const existing = await db.committee.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Committee not found");

  const committee = await db.committee.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.name !== undefined && { name: parsed.name }),
      ...(parsed.description !== undefined && { description: parsed.description }),
      ...(parsed.headUserId !== undefined && { headUserId: parsed.headUserId }),
      ...(parsed.viceHeadUserId !== undefined && { viceHeadUserId: parsed.viceHeadUserId }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "committee.edit",
    targetType: "Committee",
    targetId: parsed.id,
    details: { changes: { name: parsed.name, headUserId: parsed.headUserId } },
  });

  return committee;
}

export async function deleteCommittee(input: { id: string }) {
  const { userId } = await requireHeadSession();
  const parsed = deleteCommitteeSchema.parse(input);

  const memberCount = await db.volunteerProfile.count({ where: { committeeId: parsed.id } });
  const taskCount = await db.task.count({ where: { committeeId: parsed.id } });
  if (memberCount > 0 || taskCount > 0) {
    throw new Error(`CONFLICT: Cannot delete committee with ${memberCount} members and ${taskCount} tasks`);
  }

  await db.committee.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "committee.delete",
    targetType: "Committee",
    targetId: parsed.id,
    details: { action: "deleted" },
  });
}

export async function getCommittees() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  const isAdmin = can(user, "committee.view.all");

  if (isAdmin) {
    return db.committee.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        head: { select: { id: true, name: true, email: true } },
        viceHead: { select: { id: true, name: true, email: true } },
        _count: { select: { members: true, tasks: true } },
      },
    });
  }

  return db.committee.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      head: { select: { id: true, name: true, email: true } },
      viceHead: { select: { id: true, name: true, email: true } },
      _count: { select: { members: true, tasks: true } },
    },
  });
}

export async function getCommitteeById(committeeId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.committee.findUnique({
    where: { id: committeeId },
    include: {
      head: { select: { id: true, name: true, email: true } },
      viceHead: { select: { id: true, name: true, email: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      },
      tasks: {
        orderBy: { createdAt: "desc" },
        include: {
          assignedTo: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
        },
      },
    },
  });
}

// ─── Membership ────────────────────────────────────────

export async function joinCommittee(input: JoinCommitteeInput) {
  const { userId } = await requireVolunteerSession();
  const parsed = joinCommitteeSchema.parse(input);

  const committee = await db.committee.findUnique({ where: { id: parsed.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const existing = await db.volunteerProfile.findUnique({ where: { userId } });
  if (existing) {
    throw new Error("CONFLICT: You already belong to a committee");
  }

  const profile = await db.volunteerProfile.create({
    data: {
      userId,
      committeeId: parsed.committeeId,
    },
  });

  if (committee.headUserId) {
    await createNotification({
      userId: committee.headUserId,
      type: "committee_member_added",
      title: "New Committee Member",
      body: `A new volunteer has joined ${committee.name}.`,
      link: `/dashboard/admin/committees`,
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "committee.member.approve",
    targetType: "VolunteerProfile",
    targetId: profile.id,
    details: { committeeId: parsed.committeeId, action: "joined" },
  });

  return profile;
}

export async function approveJoinRequest(input: ApproveJoinRequestInput) {
  const { userId: approverId } = await requireCommitteeLeaderSession(input.committeeId);
  const parsed = approveJoinRequestSchema.parse(input);

  if (!input.approved) {
    const profile = await db.volunteerProfile.findFirst({
      where: { userId: input.userId, committeeId: input.committeeId },
    });
    if (profile) {
      await db.volunteerProfile.delete({ where: { id: profile.id } });
    }
    return { approved: false };
  }

  const committee = await db.committee.findUnique({ where: { id: input.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const profile = await db.volunteerProfile.findFirst({
    where: { userId: input.userId, committeeId: input.committeeId },
  });
  if (!profile) throw new Error("NOT_FOUND: No join request found for this user");

  await createNotification({
    userId: input.userId,
    type: "committee_joined",
    title: "Committee Membership Approved",
    body: `Your request to join ${committee.name} has been approved.`,
    link: "/dashboard/volunteer",
  });

  await createAuditLog({
    actorUserId: approverId,
    action: "committee.member.approve",
    targetType: "VolunteerProfile",
    targetId: profile.id,
    details: { committeeId: input.committeeId, volunteerUserId: input.userId, approved: true },
  });

  return { approved: true };
}

export async function removeVolunteer(input: RemoveVolunteerInput) {
  const { userId: removerId } = await requireCommitteeLeaderSession(input.committeeId);
  const parsed = removeVolunteerSchema.parse(input);

  const profile = await db.volunteerProfile.findFirst({
    where: { userId: input.userId, committeeId: input.committeeId },
  });
  if (!profile) throw new Error("NOT_FOUND: Volunteer not found in this committee");

  await db.volunteerProfile.delete({ where: { id: profile.id } });

  await createNotification({
    userId: input.userId,
    type: "committee_member_removed",
    title: "Removed from Committee",
    body: "You have been removed from your committee.",
    link: "/dashboard",
  });

  await createAuditLog({
    actorUserId: removerId,
    action: "committee.member.remove",
    targetType: "VolunteerProfile",
    targetId: profile.id,
    details: { committeeId: input.committeeId, volunteerUserId: input.userId },
  });
}

export async function getMyVolunteerProfile() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.volunteerProfile.findUnique({
    where: { userId: session.user.id },
    include: {
      committee: true,
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });
}

// ─── Task CRUD ─────────────────────────────────────────

export async function createTask(input: CreateTaskInput) {
  const { userId } = await requireCommitteeLeaderSession(input.committeeId);
  const parsed = createTaskSchema.parse(input);

  const task = await db.task.create({
    data: {
      committeeId: parsed.committeeId,
      title: parsed.title,
      description: parsed.description,
      pointValue: parsed.pointValue,
      assignedToUserId: parsed.assignedToUserId,
      createdByUserId: userId,
    },
    include: {
      assignedTo: { select: { id: true, name: true } },
    },
  });

  if (parsed.assignedToUserId) {
    await createNotification({
      userId: parsed.assignedToUserId,
      type: "task_assigned",
      title: "New Task Assigned",
      body: `You have been assigned a new task: "${parsed.title}" (${parsed.pointValue} points)`,
      link: "/dashboard/volunteer/tasks",
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.task.create",
    targetType: "Task",
    targetId: task.id,
    details: { title: parsed.title, pointValue: parsed.pointValue, committeeId: parsed.committeeId },
  });

  return task;
}

export async function updateTask(input: UpdateTaskInput) {
  const { userId } = await requireVolunteerSession();
  const parsed = updateTaskSchema.parse(input);

  const existing = await db.task.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Task not found");

  const isAssignee = existing.assignedToUserId === userId;
  const userRoles = await getUserWithRoles(userId);
  const isAdmin = can(userRoles, "committee.view.all");

  if (!isAssignee && !isAdmin) {
    const committee = await db.committee.findUnique({ where: { id: existing.committeeId } });
    if (!committee) throw new Error("NOT_FOUND: Committee not found");
    const isHead = committee.headUserId === userId;
    const isViceHead = committee.viceHeadUserId === userId;
    if (!isHead && !isViceHead) {
      throw new Error("FORBIDDEN: Must be task assignee, committee leader, or admin");
    }
  }

  const task = await db.task.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.description !== undefined && { description: parsed.description }),
      ...(parsed.pointValue !== undefined && { pointValue: parsed.pointValue }),
      ...(parsed.assignedToUserId !== undefined && { assignedToUserId: parsed.assignedToUserId }),
      ...(parsed.status !== undefined && {
        status: parsed.status,
        completedAt: parsed.status === "DONE" ? new Date() : null,
      }),
      ...(parsed.submissionUrl !== undefined && { submissionUrl: parsed.submissionUrl }),
      ...(parsed.notes !== undefined && { notes: parsed.notes }),
    },
  });

  if (parsed.assignedToUserId && parsed.assignedToUserId !== existing.assignedToUserId) {
    await createNotification({
      userId: parsed.assignedToUserId,
      type: "task_assigned",
      title: "Task Assigned to You",
      body: `You have been assigned: "${task.title}"`,
      link: "/dashboard/volunteer/tasks",
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.task.edit",
    targetType: "Task",
    targetId: parsed.id,
    details: { changes: { status: parsed.status, assignedToUserId: parsed.assignedToUserId } },
  });

  return task;
}

export async function deleteTask(input: { id: string }) {
  const { userId } = await requireVolunteerSession();
  const parsed = deleteTaskSchema.parse(input);

  const task = await db.task.findUnique({ where: { id: parsed.id } });
  if (!task) throw new Error("NOT_FOUND: Task not found");

  const committee = await db.committee.findUnique({ where: { id: task.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const isHead = committee.headUserId === userId;
  const deleterRoles = await getUserWithRoles(userId);
  const isHov = can(deleterRoles, "committee.view.all");
  if (!isHead && !isHov) {
    throw new Error("FORBIDDEN: Only committee head or Head of Volunteers can delete tasks");
  }

  await db.task.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.task.delete",
    targetType: "Task",
    targetId: parsed.id,
    details: { action: "deleted", committeeId: task.committeeId },
  });
}

export async function updateTaskStatus(input: UpdateTaskStatusInput) {
  const { userId } = await requireVolunteerSession();
  const parsed = updateTaskStatusSchema.parse(input);

  const task = await db.task.findUnique({ where: { id: parsed.taskId } });
  if (!task) throw new Error("NOT_FOUND: Task not found");

  const isAssignee = task.assignedToUserId === userId;
  if (!isAssignee) {
    throw new Error("FORBIDDEN: Only the assigned volunteer can update task status");
  }

  const updated = await db.task.update({
    where: { id: parsed.taskId },
    data: {
      status: parsed.status,
      submissionUrl: parsed.submissionUrl,
      notes: parsed.notes,
      completedAt: parsed.status === "DONE" ? new Date() : null,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.task.complete",
    targetType: "Task",
    targetId: parsed.taskId,
    details: { status: parsed.status },
  });

  return updated;
}

export async function getTasksForCommittee(committeeId: string) {
  const { userId } = await requireCommitteeLeaderSession(committeeId);

  return db.task.findMany({
    where: { committeeId },
    orderBy: { createdAt: "desc" },
    include: {
      assignedTo: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true } },
      _count: { select: { pointsLedger: true } },
    },
  });
}

export async function getMyTasks() {
  const { userId } = await requireVolunteerSession();

  const profile = await db.volunteerProfile.findUnique({
    where: { userId },
    select: { committeeId: true },
  });

  return db.task.findMany({
    where: {
      OR: [
        { assignedToUserId: userId },
        ...(profile ? [{ committeeId: profile.committeeId }] : []),
      ],
    },
    orderBy: { createdAt: "desc" },
    include: {
      assignedTo: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      committee: { select: { id: true, name: true } },
    },
  });
}

// ─── Points ────────────────────────────────────────────

export async function awardPoints(input: AwardPointsInput) {
  const { userId } = await requireVolunteerSession();
  const parsed = awardPointsSchema.parse(input);

  const profile = await db.volunteerProfile.findUnique({
    where: { id: parsed.volunteerProfileId },
  });
  if (!profile) throw new Error("NOT_FOUND: Volunteer profile not found");

  const committee = await db.committee.findUnique({ where: { id: profile.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const isHead = committee.headUserId === userId;
  const isViceHead = committee.viceHeadUserId === userId;
  const awarderRoles = await getUserWithRoles(userId);
  const isAdmin = can(awarderRoles, "committee.view.all");
  if (!isHead && !isViceHead && !isAdmin) {
    throw new Error("FORBIDDEN: Must be committee leader or admin to award points");
  }

  const effectiveAmount = parsed.type === "PENALTY" ? -Math.abs(parsed.amount) : Math.abs(parsed.amount);
  const newBalance = profile.pointsBalance + effectiveAmount;

  const [entry] = await db.$transaction([
    db.pointsLedgerEntry.create({
      data: {
        volunteerProfileId: parsed.volunteerProfileId,
        amount: effectiveAmount,
        balanceAfter: newBalance,
        type: parsed.type,
        taskId: parsed.taskId,
        awardedByUserId: userId,
        reason: parsed.reason,
      },
    }),
    db.volunteerProfile.update({
      where: { id: parsed.volunteerProfileId },
      data: { pointsBalance: newBalance },
    }),
  ]);

  const notificationType = effectiveAmount >= 0 ? "points_awarded" : "points_deducted";
  await createNotification({
    userId: profile.userId,
    type: notificationType,
    title: effectiveAmount >= 0 ? "Points Awarded" : "Points Deducted",
    body: `${effectiveAmount >= 0 ? "+" : ""}${effectiveAmount} points: ${parsed.reason}`,
    link: "/dashboard/volunteer/points",
  });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.points.award",
    targetType: "PointsLedgerEntry",
    targetId: entry.id,
    details: { amount: effectiveAmount, type: parsed.type, volunteerUserId: profile.userId },
  });

  return entry;
}

export async function getMyPoints() {
  const { userId } = await requireVolunteerSession();

  const profile = await db.volunteerProfile.findUnique({
    where: { userId },
    include: {
      committee: { select: { id: true, name: true } },
    },
  });
  if (!profile) throw new Error("NOT_FOUND: No volunteer profile");

  const entries = await db.pointsLedgerEntry.findMany({
    where: { volunteerProfileId: profile.id },
    orderBy: { createdAt: "desc" },
    include: {
      task: { select: { id: true, title: true } },
      awardedBy: { select: { id: true, name: true } },
    },
  });

  return {
    profile,
    entries,
    balance: profile.pointsBalance,
  };
}

// ─── Cross-Committee Activity Feed (Super Admin) ───────

export async function getCrossCommitteeActivity() {
  const { userId } = await requireHeadSession();

  const [tasks, points] = await Promise.all([
    db.task.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        committee: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    db.pointsLedgerEntry.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        volunteerProfile: {
          include: {
            user: { select: { id: true, name: true } },
            committee: { select: { id: true, name: true } },
          },
        },
        task: { select: { id: true, title: true } },
        awardedBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  return { tasks, points };
}

// ─── Dashboard Summary ─────────────────────────────────

export async function getVolunteerDashboardSummary() {
  const { userId } = await requireVolunteerSession();

  const profile = await db.volunteerProfile.findUnique({
    where: { userId },
    include: {
      committee: { select: { id: true, name: true } },
    },
  });

  if (!profile) {
    return {
      profile: null,
      myTasks: 0,
      pendingTasks: 0,
      completedTasks: 0,
      pointsBalance: 0,
      recentTasks: [],
    };
  }

  const [myTasks, pendingTasks, completedTasks, recentTasks] = await Promise.all([
    db.task.count({
      where: { committeeId: profile.committeeId },
    }),
    db.task.count({
      where: {
        committeeId: profile.committeeId,
        assignedToUserId: userId,
        status: { not: "DONE" },
      },
    }),
    db.task.count({
      where: {
        committeeId: profile.committeeId,
        assignedToUserId: userId,
        status: "DONE",
      },
    }),
    db.task.findMany({
      where: { committeeId: profile.committeeId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        assignedTo: { select: { id: true, name: true } },
      },
    }),
  ]);

  return {
    profile,
    myTasks,
    pendingTasks,
    completedTasks,
    pointsBalance: profile.pointsBalance,
    recentTasks,
  };
}

// ─── Volunteer-Facing Committee Info ─────────────────────

export async function getMyCommitteeInfo() {
  const { userId } = await requireVolunteerSession();

  const profile = await db.volunteerProfile.findUnique({
    where: { userId },
    include: {
      committee: {
        include: {
          head: { select: { id: true, name: true, avatarUrl: true } },
          viceHead: { select: { id: true, name: true, avatarUrl: true } },
          _count: { select: { members: true, tasks: true } },
        },
      },
    },
  });

  if (!profile) return null;
  return profile.committee;
}

export async function getVolunteerCommitteeActivity(limit = 10) {
  const { userId } = await requireVolunteerSession();

  const profile = await db.volunteerProfile.findUnique({
    where: { userId },
    select: { committeeId: true },
  });

  if (!profile) return { recentTasks: [], recentPoints: [] };

  const [recentTasks, recentPoints] = await Promise.all([
    db.task.findMany({
      where: { committeeId: profile.committeeId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        assignedTo: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    db.pointsLedgerEntry.findMany({
      where: { volunteerProfile: { committeeId: profile.committeeId } },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        volunteerProfile: {
          include: { user: { select: { id: true, name: true } } },
        },
        task: { select: { id: true, title: true } },
        awardedBy: { select: { id: true, name: true } },
      },
    }),
  ]);

  return { recentTasks, recentPoints };
}
