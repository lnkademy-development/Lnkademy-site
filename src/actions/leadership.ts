"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can } from "@/lib/authorization";
import { createNotification } from "@/lib/services/notification";
import { createAuditLog } from "@/lib/services/audit";
import {
  registerVolunteerSchema, createAmbassadorSchema, setAmbassadorTargetSchema,
  issueVolunteerCertificateSchema, addCommitteeMemberSchema, removeCommitteeMemberSchema,
} from "@/lib/validations/leadership";
import { createTaskSchema } from "@/lib/validations/volunteer";
import crypto from "crypto";
import { hashPassword } from "@better-auth/utils/password";
import { storage } from "@/lib/storage";
import { certificatePdfBuffer } from "@/lib/certificates/pdf";
import {
  resolveCertificateTemplate,
  certificateVerifyUrl,
} from "@/lib/certificates/templates";

async function requireAuth() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  return { userId: session.user.id, user };
}

function isHeadOfVolunteers(user: Awaited<ReturnType<typeof getUserWithRoles>>) {
  return can(user, "committee.view.all");
}

function generateTempPassword(): string {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

function generateVerificationCode(): string {
  return crypto.randomBytes(6).toString("hex").toUpperCase();
}

function isCommitteeLeader(user: Awaited<ReturnType<typeof getUserWithRoles>>, committee: { headUserId: string | null; viceHeadUserId: string | null }) {
  if (isHeadOfVolunteers(user)) return true;
  return committee.headUserId === user?.id || committee.viceHeadUserId === user?.id;
}

// ─── Volunteer Registration ──────────────────────────────

export async function registerVolunteer(input: { name: string; email: string; committeeId: string }) {
  const { userId, user } = await requireAuth();
  const parsed = registerVolunteerSchema.parse(input);

  const committee = await db.committee.findUnique({ where: { id: parsed.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  const canRegister = can(user, "volunteer.register");
  if (!canRegister) throw new Error("FORBIDDEN: Cannot register volunteers");

  if (!isHeadOfVolunteers(user)) {
    const isLeader = committee.headUserId === userId || committee.viceHeadUserId === userId;
    if (!isLeader) throw new Error("FORBIDDEN: Can only register volunteers into your own committee");
  }

  const existingUser = await db.user.findUnique({ where: { email: parsed.email } });
  if (existingUser) throw new Error("CONFLICT: A user with this email already exists");

  const tempPassword = generateTempPassword();
  const username = `volunteer-${parsed.name.toLowerCase().replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36)}`;

  const newUser = await db.user.create({
    data: {
      email: parsed.email,
      name: parsed.name,
      username,
      emailVerified: true,
    },
  });

  const hashedPassword = await hashPassword(tempPassword);
  await db.account.create({
    data: {
      userId: newUser.id,
      providerId: "credential",
      accountId: newUser.id,
      password: hashedPassword,
    },
  });

  await db.roleAssignment.create({
    data: {
      userId: newUser.id,
      role: "VOLUNTEER",
      scopeType: "COMMITTEE",
      scopeId: parsed.committeeId,
      grantedByUserId: userId,
    },
  });

  await db.volunteerProfile.create({
    data: {
      userId: newUser.id,
      committeeId: parsed.committeeId,
    },
  });

  await createNotification({
    userId: newUser.id,
    type: "committee_joined",
    title: "Welcome to the Team",
    body: `You have been registered as a volunteer in "${committee.name}". Sign in with your email and this temporary password to get started.`,
    link: "/sign-in",
  });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.register",
    targetType: "User",
    targetId: newUser.id,
    details: { email: parsed.email, committeeId: parsed.committeeId },
  });

  return {
    userId: newUser.id,
    email: parsed.email,
    tempPassword,
    name: parsed.name,
  };
}

// ─── Committee Members ───────────────────────────────────

export async function getCommitteeMembers(committeeId: string) {
  const { user } = await requireAuth();

  const committee = await db.committee.findUnique({ where: { id: committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  if (!isCommitteeLeader(user, committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  return db.volunteerProfile.findMany({
    where: { committeeId },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      ambassadorProfile: {
        include: { targets: true },
      },
      pointsLedger: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { joinedAt: "asc" },
  });
}

export async function addCommitteeMember(input: { committeeId: string; userId: string }) {
  const { userId: actorId, user } = await requireAuth();
  const parsed = addCommitteeMemberSchema.parse(input);

  const committee = await db.committee.findUnique({ where: { id: parsed.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  if (!isCommitteeLeader(user, committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  const existingProfile = await db.volunteerProfile.findUnique({ where: { userId: parsed.userId } });
  if (existingProfile) throw new Error("CONFLICT: User already in a committee");

  const targetUser = await db.user.findUnique({ where: { id: parsed.userId } });
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  await db.volunteerProfile.create({
    data: {
      userId: parsed.userId,
      committeeId: parsed.committeeId,
    },
  });

  await db.roleAssignment.create({
    data: {
      userId: parsed.userId,
      role: "VOLUNTEER",
      scopeType: "COMMITTEE",
      scopeId: parsed.committeeId,
      grantedByUserId: actorId,
    },
  });

  await createNotification({
    userId: parsed.userId,
    type: "committee_member_added",
    title: "Added to Committee",
    body: `You have been added to the committee "${committee.name}".`,
    link: "/dashboard/volunteer",
  });

  await createAuditLog({
    actorUserId: actorId,
    action: "volunteer.register",
    targetType: "VolunteerProfile",
    targetId: parsed.userId,
    details: { committeeId: parsed.committeeId },
  });

  return { success: true };
}

export async function removeCommitteeMemberAction(input: { committeeId: string; userId: string }) {
  const { userId: actorId, user } = await requireAuth();
  const parsed = removeCommitteeMemberSchema.parse(input);

  const committee = await db.committee.findUnique({ where: { id: parsed.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  if (!isCommitteeLeader(user, committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  const profile = await db.volunteerProfile.findUnique({ where: { userId: parsed.userId } });
  if (!profile || profile.committeeId !== parsed.committeeId) {
    throw new Error("NOT_FOUND: Volunteer not in this committee");
  }

  await db.volunteerProfile.delete({ where: { id: profile.id } });

  await db.roleAssignment.updateMany({
    where: { userId: parsed.userId, role: "VOLUNTEER", revokedAt: null },
    data: { revokedAt: new Date() },
  });

  await createNotification({
    userId: parsed.userId,
    type: "committee_member_removed",
    title: "Removed from Committee",
    body: `You have been removed from "${committee.name}".`,
  });

  await createAuditLog({
    actorUserId: actorId,
    action: "volunteer.member.remove",
    targetType: "VolunteerProfile",
    targetId: profile.id,
    details: { committeeId: parsed.committeeId },
  });

  return { success: true };
}

// ─── Task Kanban ─────────────────────────────────────────

export async function createLeadershipTask(input: { committeeId: string; title: string; description?: string; pointValue: number; assignedToUserId?: string | null }) {
  const { userId, user } = await requireAuth();
  const parsed = createTaskSchema.parse(input);

  const committee = await db.committee.findUnique({ where: { id: parsed.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  if (!isCommitteeLeader(user, committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  const task = await db.task.create({
    data: {
      committeeId: parsed.committeeId,
      title: parsed.title,
      description: parsed.description,
      pointValue: parsed.pointValue,
      assignedToUserId: parsed.assignedToUserId ?? null,
      createdByUserId: userId,
    },
    include: {
      assignedTo: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      committee: { select: { id: true, name: true } },
    },
  });

  if (parsed.assignedToUserId) {
    await createNotification({
      userId: parsed.assignedToUserId,
      type: "task_assigned",
      title: "New Task Assigned",
      body: `You have been assigned: "${parsed.title}" (${parsed.pointValue} points)`,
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

export async function updateTaskKanban(input: { taskId: string; status: "TO_DO" | "IN_PROGRESS" | "DONE"; assignedToUserId?: string | null }) {
  const { userId, user } = await requireAuth();

  const task = await db.task.findUnique({ where: { id: input.taskId } });
  if (!task) throw new Error("NOT_FOUND: Task not found");

  const committee = await db.committee.findUnique({ where: { id: task.committeeId } });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");

  if (!isCommitteeLeader(user, committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  const updated = await db.task.update({
    where: { id: input.taskId },
    data: {
      status: input.status,
      completedAt: input.status === "DONE" ? new Date() : null,
      ...(input.assignedToUserId !== undefined && { assignedToUserId: input.assignedToUserId }),
    },
    include: {
      assignedTo: { select: { id: true, name: true } },
      committee: { select: { id: true, name: true } },
    },
  });

  return updated;
}

// ─── Leadership Dashboard Summary ────────────────────────

export async function getLeadershipDashboardSummary() {
  const { userId, user } = await requireAuth();

  const isGlobal = isHeadOfVolunteers(user);

  const committees = isGlobal
    ? await db.committee.findMany({
        include: {
          _count: { select: { members: true, tasks: true } },
          head: { select: { id: true, name: true } },
          viceHead: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      })
    : await db.committee.findMany({
        where: {
          OR: [{ headUserId: userId }, { viceHeadUserId: userId }],
        },
        include: {
          _count: { select: { members: true, tasks: true } },
          head: { select: { id: true, name: true } },
          viceHead: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      });

  const myCommitteeIds = committees.map((c) => c.id);

  const [tasks, totalMembers, totalTasks] = await Promise.all([
    db.task.findMany({
      where: { committeeId: { in: myCommitteeIds } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        assignedTo: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        committee: { select: { id: true, name: true } },
      },
    }),
    db.volunteerProfile.count({
      where: { committeeId: { in: myCommitteeIds } },
    }),
    db.task.count({
      where: { committeeId: { in: myCommitteeIds } },
    }),
  ]);

  const ambassadors = isGlobal
    ? await db.ambassadorProfile.findMany({
        include: {
          volunteerProfile: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              committee: { select: { id: true, name: true } },
            },
          },
          targets: true,
        },
      })
    : await db.ambassadorProfile.findMany({
        where: { volunteerProfile: { committeeId: { in: myCommitteeIds } } },
        include: {
          volunteerProfile: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              committee: { select: { id: true, name: true } },
            },
          },
          targets: true,
        },
      });

  return {
    committees,
    tasks,
    totalMembers,
    totalTasks,
    ambassadors,
    isGlobal,
  };
}

// ─── Points ──────────────────────────────────────────────

export async function awardPointsForTask(input: { volunteerProfileId: string; amount: number; taskId: string; reason: string }) {
  const { userId, user } = await requireAuth();

  const profile = await db.volunteerProfile.findUnique({
    where: { id: input.volunteerProfileId },
    include: { committee: true },
  });
  if (!profile) throw new Error("NOT_FOUND: Volunteer profile not found");

  if (!isCommitteeLeader(user, profile.committee)) {
    throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers");
  }

  const effectiveAmount = Math.abs(input.amount);
  const newBalance = profile.pointsBalance + effectiveAmount;

  const [entry] = await db.$transaction([
    db.pointsLedgerEntry.create({
      data: {
        volunteerProfileId: input.volunteerProfileId,
        amount: effectiveAmount,
        balanceAfter: newBalance,
        type: "TASK_COMPLETION",
        taskId: input.taskId,
        awardedByUserId: userId,
        reason: input.reason,
      },
    }),
    db.volunteerProfile.update({
      where: { id: input.volunteerProfileId },
      data: { pointsBalance: newBalance },
    }),
  ]);

  await createNotification({
    userId: profile.userId,
    type: "points_awarded",
    title: "Points Awarded",
    body: `+${effectiveAmount} points: ${input.reason}`,
    link: "/dashboard/volunteer/points",
  });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.points.award",
    targetType: "PointsLedgerEntry",
    targetId: entry.id,
    details: { amount: effectiveAmount, taskId: input.taskId, volunteerUserId: profile.userId },
  });

  return entry;
}

// ─── Ambassadors ─────────────────────────────────────────

export async function getAmbassadors() {
  const { user } = await requireAuth();
  const isGlobal = isHeadOfVolunteers(user);

  if (!isGlobal && !can(user, "volunteer.points.view")) {
    throw new Error("FORBIDDEN: Cannot view ambassadors");
  }

  const where = isGlobal ? {} : { volunteerProfile: { committee: { headUserId: user.id } } };

  return db.ambassadorProfile.findMany({
    where,
    include: {
      volunteerProfile: {
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          committee: { select: { id: true, name: true } },
        },
      },
      targets: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createAmbassador(input: { volunteerProfileId: string; institutionName: string }) {
  const { userId, user } = await requireAuth();
  const parsed = createAmbassadorSchema.parse(input);

  if (!isHeadOfVolunteers(user)) {
    throw new Error("FORBIDDEN: Only Head of Volunteers can create ambassadors");
  }

  const profile = await db.volunteerProfile.findUnique({ where: { id: parsed.volunteerProfileId } });
  if (!profile) throw new Error("NOT_FOUND: Volunteer profile not found");

  const existing = await db.ambassadorProfile.findUnique({ where: { volunteerProfileId: parsed.volunteerProfileId } });
  if (existing) throw new Error("CONFLICT: This volunteer is already an ambassador");

  const ambassador = await db.ambassadorProfile.create({
    data: {
      volunteerProfileId: parsed.volunteerProfileId,
      userId: profile.userId,
      institutionName: parsed.institutionName,
    },
    include: {
      volunteerProfile: {
        include: {
          user: { select: { id: true, name: true } },
          committee: { select: { id: true, name: true } },
        },
      },
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "ambassador.manage",
    targetType: "AmbassadorProfile",
    targetId: ambassador.id,
    details: { institutionName: parsed.institutionName, volunteerProfileId: parsed.volunteerProfileId },
  });

  return ambassador;
}

export async function setAmbassadorTarget(input: {
  ambassadorId: string; metricType: "SIGNUPS_REFERRED" | "EVENTS_HOSTED" | "COURSES_PROMOTED" | "SOCIAL_CAMPAIGNS" | "CUSTOM";
  metricTypeCustom?: string; targetNumber: number; deadline?: string; label?: string;
}) {
  const { userId, user } = await requireAuth();
  const parsed = setAmbassadorTargetSchema.parse(input);

  if (!isHeadOfVolunteers(user)) {
    throw new Error("FORBIDDEN: Only Head of Volunteers can set ambassador targets");
  }

  const ambassador = await db.ambassadorProfile.findUnique({ where: { id: parsed.ambassadorId } });
  if (!ambassador) throw new Error("NOT_FOUND: Ambassador not found");

  const target = await db.ambassadorTarget.create({
    data: {
      ambassadorId: parsed.ambassadorId,
      metricType: parsed.metricType,
      metricTypeCustom: parsed.metricTypeCustom,
      targetNumber: parsed.targetNumber,
      currentValue: 0,
      deadline: parsed.deadline ? new Date(parsed.deadline) : null,
      label: parsed.label,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "ambassador.manage",
    targetType: "AmbassadorTarget",
    targetId: target.id,
    details: { metricType: parsed.metricType, targetNumber: parsed.targetNumber },
  });

  return target;
}

export async function updateAmbassadorProgress(input: { targetId: string; currentValue: number }) {
  const { user } = await requireAuth();

  if (!isHeadOfVolunteers(user)) {
    throw new Error("FORBIDDEN: Only Head of Volunteers can update ambassador progress");
  }

  const target = await db.ambassadorTarget.findUnique({ where: { id: input.targetId } });
  if (!target) throw new Error("NOT_FOUND: Ambassador target not found");

  return db.ambassadorTarget.update({
    where: { id: input.targetId },
    data: { currentValue: input.currentValue },
  });
}

// ─── Volunteer Certificates ──────────────────────────────

export async function issueVolunteerCertificate(input: { volunteerProfileId: string; title: string; message?: string }) {
  const { userId, user } = await requireAuth();
  const parsed = issueVolunteerCertificateSchema.parse(input);

  const profile = await db.volunteerProfile.findUnique({
    where: { id: parsed.volunteerProfileId },
    include: {
      user: { select: { id: true, name: true } },
      committee: { select: { id: true, name: true, headUserId: true, viceHeadUserId: true } },
      pointsLedger: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { balanceAfter: true },
      },
    },
  });
  if (!profile) throw new Error("NOT_FOUND: Volunteer profile not found");

  if (!isCommitteeLeader(user, { headUserId: profile.committee.headUserId, viceHeadUserId: profile.committee.viceHeadUserId })) {
    if (!isHeadOfVolunteers(user)) {
      throw new Error("FORBIDDEN: Must be committee leader or Head of Volunteers to issue certificates");
    }
  }

  const verificationCode = generateVerificationCode();
  const points = profile.pointsLedger[0]?.balanceAfter ?? 0;

  const template = await resolveCertificateTemplate("VOLUNTEER");
  const certificate = await db.volunteerCertificate.create({
    data: {
      userId: profile.userId,
      volunteerProfileId: parsed.volunteerProfileId,
      committeeId: profile.committeeId,
      issuedByUserId: userId,
      verificationCode,
      title: parsed.title,
      message: parsed.message,
      certificateTemplateId: template.id ?? null,
    },
  });

  const pdfKey = `certificates/volunteer/${certificate.id}.pdf`;
  const issuerName = (
    await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })
  )?.name ?? "LNKADEMY";
  const pdfBuffer = certificatePdfBuffer(template, {
    recipientName: profile.user.name,
    mainLine: parsed.title,
    details: [
      { label: "Committee", value: profile.committee.name },
      { label: "Issued By", value: issuerName },
      { label: "Points", value: String(points) },
      {
        label: "Date Issued",
        value: certificate.issuedAt.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        }),
      },
    ],
    message: parsed.message,
    code: verificationCode,
    dateIssued: certificate.issuedAt.toLocaleDateString("en-US"),
    verifyUrl: certificateVerifyUrl(verificationCode),
  });
  await storage.upload(pdfKey, pdfBuffer, "application/pdf");

  await db.volunteerCertificate.update({
    where: { id: certificate.id },
    data: { pdfUrl: `/api/storage/signed?key=${encodeURIComponent(pdfKey)}` },
  });

  await createNotification({
    userId: profile.userId,
    type: "certificate_issued",
    title: "Volunteer Certificate Issued",
    body: `You have received a certificate: "${parsed.title}" for your volunteer work in "${profile.committee.name}".`,
    link: `/verify/volunteer/${verificationCode}`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "volunteer.certificate.issue",
    targetType: "VolunteerCertificate",
    targetId: certificate.id,
    details: { volunteerUserId: profile.userId, committeeId: profile.committeeId },
  });

  return {
    ...certificate,
    volunteerName: profile.user.name,
    committeeName: profile.committee.name,
    points,
  };
}

export async function getVolunteerCertificates(volunteerProfileId: string) {
  const { user } = await requireAuth();

  const profile = await db.volunteerProfile.findUnique({
    where: { id: volunteerProfileId },
    select: { committeeId: true, userId: true },
  });
  if (!profile) throw new Error("NOT_FOUND: Volunteer profile not found");

  const isOwner = profile.userId === user.id;
  const committee = await db.committee.findUnique({ where: { id: profile.committeeId } });

  if (!isOwner && !isCommitteeLeader(user, committee!)) {
    throw new Error("FORBIDDEN: Cannot view these certificates");
  }

  return db.volunteerCertificate.findMany({
    where: { volunteerProfileId },
    include: {
      issuedBy: { select: { id: true, name: true } },
      committee: { select: { id: true, name: true } },
    },
    orderBy: { issuedAt: "desc" },
  });
}

export async function getAllLeadershipCertificates() {
  const { user } = await requireAuth();
  const isGlobal = isHeadOfVolunteers(user);

  const where = isGlobal ? {} : { committee: { OR: [{ headUserId: user.id }, { viceHeadUserId: user.id }] } };

  return db.volunteerCertificate.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, email: true } },
      committee: { select: { id: true, name: true } },
      issuedBy: { select: { id: true, name: true } },
    },
    orderBy: { issuedAt: "desc" },
  });
}
