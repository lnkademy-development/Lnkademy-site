"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { can, getUserWithRoles, hasRole, isSuperAdmin, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { createNotification } from "@/lib/services/notification";
import { getWithdrawableBalance } from "@/lib/services/wallet";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { setSetting } from "@/lib/services/settings";
import { buildFormAnswerSchema } from "@/lib/validations/dynamic-forms";
import {
  INSTRUCTOR_INTAKE_SETTING_KEY,
  getInstructorIntakeFields,
} from "@/lib/services/instructor-intake";
import {
  BADGE_TITLE_TIERS,
  computeBadgeMetricValue,
  getInstructorBadgeStanding,
} from "@/lib/services/badges";
import {
  applyAsInstructorSchema,
  reviewInstructorApplicationSchema,
  appointAssistantSchema,
  revokeAssistantSchema,
  updateInstructorHubPolicySchema,
  instructorIntakeConfigSchema,
  type ApplyAsInstructorInput,
  type ReviewInstructorApplicationInput,
  type AppointAssistantInput,
  type RevokeAssistantInput,
  type UpdateInstructorHubPolicyInput,
  type InstructorIntakeConfigInput,
} from "@/lib/validations/instructor";
import {
  computeHubTrack,
  getOrCreateHubPolicy,
} from "@/lib/services/instructor-hub";
import { serializeDecimal } from "@/lib/utils";

// ─── Session Helpers ───────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.apply")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!isSuperAdmin(user) && !can(user, "instructor.application.review")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

async function assertInstructorCourseOwner(courseId: string, userId: string): Promise<void> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId) throw new Error("FORBIDDEN: Not course owner");
}

// ─── Apply as Instructor ──────────────────────────────

export async function applyAsInstructor(input: ApplyAsInstructorInput) {
  const { userId } = await requireStudentSession();
  const parsed = applyAsInstructorSchema.parse(input);

  const intakeFields = await getInstructorIntakeFields();
  const intakeSchema = buildFormAnswerSchema(intakeFields);
  const intake = intakeSchema.parse(parsed.hubIntake);

  const existing = await db.roleApplication.findUnique({
    where: { userId_targetRole: { userId, targetRole: "INSTRUCTOR" } },
  });
  if (existing && existing.status !== "REJECTED") {
    throw new Error("CONFLICT: You already have a pending or approved application");
  }

  const application = await db.roleApplication.create({
    data: {
      userId,
      targetRole: "INSTRUCTOR",
      status: "APPLIED",
      payload: {
        bio: parsed.bio,
        experience: parsed.experience,
        domains: parsed.domains,
        cvUrl: parsed.cvUrl,
        socialLinks: parsed.socialLinks,
        hubIntake: intake as Prisma.InputJsonValue,
      },
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "instructor.apply",
    targetType: "RoleApplication",
    targetId: application.id,
    details: { domains: parsed.domains },
  });

  await createNotification({
    userId: userId,
    type: "application_submitted",
    title: "Instructor Application Submitted",
    body: "Your instructor application has been submitted for review.",
    link: "/dashboard",
  });

  return application;
}

// ─── Get My Application ────────────────────────────────

export async function getMyApplication() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.roleApplication.findUnique({
    where: { userId_targetRole: { userId: session.user.id, targetRole: "INSTRUCTOR" } },
    include: {
      reviewedBy: { select: { id: true, name: true } },
    },
  });
}

// ─── Admin: Get All Instructor Applications ────────────

export async function getInstructorApplications() {
  const { user } = await requireAdminSession();

  return db.roleApplication.findMany({
    where: { targetRole: "INSTRUCTOR" },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });
}

// ─── Admin: Review Application ─────────────────────────

export async function reviewInstructorApplication(input: ReviewInstructorApplicationInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = reviewInstructorApplicationSchema.parse(input);

  const application = await db.roleApplication.findUnique({
    where: { id: parsed.applicationId },
    include: { user: { select: { id: true, name: true } } },
  });
  if (!application) throw new Error("NOT_FOUND: Application not found");
  if (application.status !== "APPLIED") {
    throw new Error(`CONFLICT: Application is ${application.status} — only APPLIED can be reviewed`);
  }
  if (application.userId === adminUserId) {
    throw new Error("FORBIDDEN: Cannot review your own application");
  }

  const updated = await db.roleApplication.update({
    where: { id: parsed.applicationId },
    data: {
      status: parsed.decision,
      reviewedByUserId: adminUserId,
      rejectionReason: parsed.decision === "REJECTED" ? parsed.rejectionReason : null,
      reviewedAt: new Date(),
    },
  });

  if (parsed.decision === "APPROVED") {
    await db.roleAssignment.create({
      data: {
        userId: application.userId,
        role: "INSTRUCTOR",
        scopeType: "GLOBAL",
        grantedByUserId: adminUserId,
      },
    });

    const profilePayload = application.payload as Record<string, unknown>;
    const intake =
      (profilePayload.hubIntake as Record<string, unknown> | undefined) ?? null;

    let hubTrack: "BEGINNER" | "ADVANCED" | "EXEMPT" | null = null;
    let hubTrackReason: string | null = null;

    if (parsed.trackOverride) {
      hubTrack = parsed.trackOverride;
      hubTrackReason = parsed.trackOverrideReason
        ? `Admin override to ${parsed.trackOverride}: ${parsed.trackOverrideReason}`
        : `Admin override to ${parsed.trackOverride}`;
    } else if (intake) {
      const [policy, publishedCourses] = await Promise.all([
        getOrCreateHubPolicy(),
        db.course.count({
          where: { instructorId: application.userId, status: "PUBLISHED" },
        }),
      ]);
      const decision = computeHubTrack(intake, policy, publishedCourses);
      hubTrack = decision.track;
      hubTrackReason = decision.reason;
    }

    await db.instructorProfile.create({
      data: {
        userId: application.userId,
        bio: (profilePayload.bio as string) ?? "",
        experience: (profilePayload.experience as string) ?? null,
        domains: (profilePayload.domains as string[]) ?? [],
        cvUrl: (profilePayload.cvUrl as string) ?? null,
        socialLinks: (profilePayload.socialLinks as object) ?? {},
        hubTrack,
        hubTrackAssignedAt: hubTrack ? new Date() : null,
        hubTrackAssignedById: hubTrack ? adminUserId : null,
        hubTrackReason,
      },
    });

    await createNotification({
      userId: application.userId,
      type: "application_approved",
      title: "Instructor Application Approved",
      body: "Congratulations! Your instructor application has been approved.",
      link: "/dashboard/instructor",
    });
  } else {
    await createNotification({
      userId: application.userId,
      type: "application_rejected",
      title: "Instructor Application Rejected",
      body: parsed.rejectionReason
        ? `Your instructor application was not approved: ${parsed.rejectionReason}`
        : "Your instructor application was not approved at this time.",
      link: "/dashboard",
    });
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "instructor.application.review",
    targetType: "RoleApplication",
    targetId: parsed.applicationId,
    details: { decision: parsed.decision, applicantUserId: application.userId },
  });

  return updated;
}

// ─── Admin: Instructor Hub Policy ──────────────────────

async function requireAdminHubSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

export async function getInstructorHubPolicy() {
  await requireAdminHubSession();
  return getOrCreateHubPolicy();
}

export async function updateInstructorHubPolicy(input: UpdateInstructorHubPolicyInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = updateInstructorHubPolicySchema.parse(input);

  const policy = await db.instructorHubPolicy.upsert({
    where: { id: "singleton" },
    update: { ...parsed, updatedById: userId },
    create: { id: "singleton", ...parsed, updatedById: userId },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "instructor.hub.policy.update",
    targetType: "InstructorHubPolicy",
    targetId: "singleton",
    details: { ...parsed },
  });

  return policy;
}

// ─── Instructor Intake Questions ──────────────────────

export async function getPublicInstructorIntakeConfig() {
  return getInstructorIntakeFields();
}

export async function getInstructorIntakeConfig() {
  await requireAdminHubSession();
  const {
    INSTRUCTOR_INTAKE_ALLOWED_TYPES,
    getDefaultInstructorIntakeFields,
  } = await import("@/lib/services/instructor-intake");
  return {
    fields: await getInstructorIntakeFields(),
    defaultFields: getDefaultInstructorIntakeFields(),
    allowedTypes: [...INSTRUCTOR_INTAKE_ALLOWED_TYPES],
  };
}

export async function updateInstructorIntakeConfig(input: InstructorIntakeConfigInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = instructorIntakeConfigSchema.parse(input);

  const { allowed } = await checkRateLimit(`instructor-intake:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await setSetting(
    INSTRUCTOR_INTAKE_SETTING_KEY,
    parsed.fields,
    "JSON",
    "Instructor application intake questions rendered on /apply/instructor",
    userId
  );

  await createAuditLog({
    actorUserId: userId,
    action: "instructor.intake.update",
    targetType: "PlatformSetting",
    targetId: INSTRUCTOR_INTAKE_SETTING_KEY,
    details: { fieldCount: parsed.fields.length },
  });

  return parsed.fields;
}

// ─── Instructor: Get Analytics ─────────────────────────

export async function getInstructorAnalytics() {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      enrolledCount: true,
      averageRating: true,
      price: true,
    },
  });

  const courseIds = courses.map((c) => c.id);

  const [enrollmentCounts, reviewStats, recentEnrollments, totalEarnings] = await Promise.all([
    db.enrollment.groupBy({
      by: ["courseId"],
      where: { courseId: { in: courseIds } },
      _count: true,
    }),
    db.courseReview.groupBy({
      by: ["courseId"],
      where: { courseId: { in: courseIds } },
      _avg: { rating: true },
      _count: true,
    }),
    db.enrollment.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: { enrolledAt: "desc" },
      take: 10,
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
    db.walletLedgerEntry.aggregate({
      where: {
        type: "INSTRUCTOR_EARNING",
        wallet: { userId: userId },
      },
      _sum: { amount: true },
    }),
  ]);

  const courseAnalytics = courses.map((course) => {
    const enrollmentCount = enrollmentCounts.find((e) => e.courseId === course.id)?._count ?? 0;
    const reviewStat = reviewStats.find((r) => r.courseId === course.id);
    return {
      ...course,
      price: course.price != null ? Number(course.price) : null,
      liveEnrollmentCount: enrollmentCount,
      averageRating: reviewStat?._avg.rating ?? course.averageRating,
      reviewCount: reviewStat?._count ?? 0,
    };
  });

  return serializeDecimal({
    courses: courseAnalytics,
    recentEnrollments,
    totalEarnings: Number(totalEarnings._sum.amount ?? 0),
    totalStudents: enrollmentCounts.reduce((sum, e) => sum + e._count, 0),
    totalCourses: courses.length,
  });
}

// ─── Instructor: Get Earnings ──────────────────────────

export async function getInstructorEarnings() {
  const { userId } = await requireInstructorSession();

  const wallet = await db.wallet.findUnique({
    where: { userId },
    select: { id: true, balance: true },
  });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  const ledgerEntries = await db.walletLedgerEntry.findMany({
    where: { walletId: wallet.id, type: { in: ["INSTRUCTOR_EARNING", "PAYOUT"] } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const payoutRequests = await db.payoutRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const settlements = await db.commissionSettlement.findMany({
    where: { instructorId: userId },
    select: { grossAmount: true, netAmount: true, commissionAmount: true },
  });

  const totalEarnings = ledgerEntries
    .filter((e) => e.type === "INSTRUCTOR_EARNING")
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const totalPaidOut = ledgerEntries
    .filter((e) => e.type === "PAYOUT")
    .reduce((sum, e) => sum + Math.abs(Number(e.amount)), 0);

  // NET = gross − commission, kept accounting-consistent. Legacy earnings
  // (credited before CommissionSettlement existed) are treated as fully net.
  const settledGross = settlements.reduce((s, x) => s + Number(x.grossAmount), 0);
  const settledNet = settlements.reduce((s, x) => s + Number(x.netAmount), 0);
  const settledCommission = settlements.reduce((s, x) => s + Number(x.commissionAmount), 0);
  const legacyUnsettledNet = Math.max(0, totalEarnings - settledNet);
  const grossEarnings = settledGross + legacyUnsettledNet;
  const commissionTotal = grossEarnings - totalEarnings;

  const pendingPayoutAmount = payoutRequests
    .filter((pr) => pr.status === "PENDING_APPROVAL")
    .reduce((sum, pr) => sum + Number(pr.amount), 0);

  const approvedPayoutAmount = payoutRequests
    .filter((pr) => pr.status === "APPROVED" || pr.status === "PROCESSING")
    .reduce((sum, pr) => sum + Number(pr.amount), 0);

  const completedPayoutAmount = payoutRequests
    .filter((pr) => pr.status === "COMPLETED")
    .reduce((sum, pr) => sum + Number(pr.amount), 0);

  // Expose only the fields the dashboard UI needs, and serialize every value
  // so Prisma Decimal objects (amount, balanceAfter, …) become plain numbers
  // before crossing the server→client boundary (Next.js Flight/RSC).
  const clientLedgerEntries = serializeDecimal(
    ledgerEntries.map((e) => ({
      id: e.id,
      amount: Number(e.amount),
      type: e.type,
      description: e.description,
      createdAt: e.createdAt,
    })),
  );

  const clientPayoutRequests = serializeDecimal(
    payoutRequests.map((pr) => ({
      id: pr.id,
      amount: Number(pr.amount),
      status: pr.status,
      paymentMethod: pr.paymentMethod,
      createdAt: pr.createdAt,
    })),
  );

  return {
    balance: Number(wallet.balance),
    netEarnings: totalEarnings,
    grossEarnings,
    commissionTotal,
    totalEarnings,
    totalPaidOut,
    availableForPayout: await getWithdrawableBalance(wallet.id),
    pendingPayoutAmount,
    approvedPayoutAmount,
    completedPayoutAmount,
    ledgerEntries: clientLedgerEntries,
    payoutRequests: clientPayoutRequests,
  };
}

// ─── Instructor: Appoint Assistant ─────────────────────

export async function appointAssistant(input: AppointAssistantInput) {
  const { userId, user } = await requireInstructorSession();
  if (!(await isFeatureEnabled("instructor_assistants"))) {
    throw new Error("CONFLICT: Instructor assistants are currently disabled");
  }
  const parsed = appointAssistantSchema.parse(input);

  await assertInstructorCourseOwner(parsed.courseId, userId);

  const targetUser = await getUserWithRoles(parsed.userId);
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  const existingAssignment = targetUser.roleAssignments.find(
    (ra) =>
      ra.role === "INSTRUCTOR_ASSOCIATE" &&
      ra.scopeType === "COURSE" &&
      ra.scopeId === parsed.courseId &&
      !ra.revokedAt
  );
  if (existingAssignment) {
    throw new Error("CONFLICT: User is already an assistant for this course");
  }

  const assignment = await db.roleAssignment.create({
    data: {
      userId: parsed.userId,
      role: "INSTRUCTOR_ASSOCIATE",
      scopeType: "COURSE",
      scopeId: parsed.courseId,
      grantedByUserId: userId,
      notes: parsed.notes,
    },
  });

  await createNotification({
    userId: parsed.userId,
    type: "assistant_appointed",
    title: "Course Assistant Role",
    body: "You have been appointed as a course assistant.",
    link: `/dashboard/instructor/courses/${parsed.courseId}`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "instructor.assistant.appoint",
    targetType: "UserRoleAssignment",
    targetId: assignment.id,
    details: { courseId: parsed.courseId, assistantUserId: parsed.userId },
  });

  return assignment;
}

// ─── Instructor: Revoke Assistant ──────────────────────

export async function revokeAssistant(input: RevokeAssistantInput) {
  const { userId } = await requireInstructorSession();
  if (!(await isFeatureEnabled("instructor_assistants"))) {
    throw new Error("CONFLICT: Instructor assistants are currently disabled");
  }
  const parsed = revokeAssistantSchema.parse(input);

  const assignment = await db.roleAssignment.findUnique({
    where: { id: parsed.roleAssignmentId },
  });
  if (!assignment) throw new Error("NOT_FOUND: Assignment not found");
  if (assignment.role !== "INSTRUCTOR_ASSOCIATE") {
    throw new Error("CONFLICT: This is not an assistant assignment");
  }
  if (assignment.grantedByUserId !== userId) {
    throw new Error("FORBIDDEN: You did not create this assignment");
  }

  const updated = await db.roleAssignment.update({
    where: { id: parsed.roleAssignmentId },
    data: { revokedAt: new Date() },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "instructor.assistant.appoint",
    targetType: "UserRoleAssignment",
    targetId: parsed.roleAssignmentId,
    details: { action: "revoked", assistantUserId: assignment.userId },
  });

  return updated;
}

// ─── Instructor: List Assistants ───────────────────────

export async function listAssistants() {
  const { userId } = await requireInstructorSession();
  if (!(await isFeatureEnabled("instructor_assistants"))) {
    throw new Error("CONFLICT: Instructor assistants are currently disabled");
  }

  const assignments = await db.roleAssignment.findMany({
    where: {
      role: "INSTRUCTOR_ASSOCIATE",
      grantedByUserId: userId,
      revokedAt: null,
    },
    include: {
      user: { select: { id: true, name: true, email: true, username: true, avatarUrl: true } },
    },
    orderBy: { grantedAt: "desc" },
  });

  const courses = await db.course.findMany({
    where: { instructorId: userId },
    select: { id: true, title: true },
  });

  return { assignments, courses };
}

// ─── Instructor: Get My Courses ────────────────────────

export async function getMyCourses() {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, slug: true, status: true, enrolledCount: true, averageRating: true,
      price: true, createdAt: true,
    },
  });

  return courses.map((c) => ({ ...c, price: c.price != null ? Number(c.price) : null }));
}

// ─── Get Instructor Dashboard Summary ──────────────────

// ─── Instructor Referral Stats ─────────────────────────

export async function getMyReferralLink() {
  const { userId } = await requireInstructorSession();
  if (!(await isFeatureEnabled("instructor_referral"))) {
    return null;
  }

  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { referralToken: true },
  });

  if (!profile?.referralToken) {
    return null;
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${origin}/r/${profile.referralToken}`;
}

export async function getInstructorReferralStats() {
  const { userId } = await requireInstructorSession();
  if (!(await isFeatureEnabled("instructor_referral"))) {
    throw new Error("CONFLICT: The instructor referral program is currently disabled");
  }

  const enrollments = await db.enrollment.findMany({
    where: { referredByUserId: userId },
    select: {
      id: true,
      enrolledAt: true,
      course: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true } },
      walletDebitEntry: { select: { amount: true } },
    },
    orderBy: { enrolledAt: "desc" },
  });

  const totalReferralEnrollments = enrollments.length;
  const totalReferralRevenue = enrollments.reduce((sum, e) => {
    return sum + (e.walletDebitEntry ? Number(e.walletDebitEntry.amount) : 0);
  }, 0);

  return {
    totalReferralEnrollments,
    totalReferralRevenue,
    enrollments: enrollments.map((e) => ({
      id: e.id,
      enrolledAt: e.enrolledAt,
      courseTitle: e.course.title,
      courseSlug: e.course.slug,
      studentName: e.user.name,
      amount: e.walletDebitEntry ? Number(e.walletDebitEntry.amount) : 0,
    })),
  };
}

export async function getInstructorDashboardSummary() {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      enrolledCount: true,
      averageRating: true,
    },
  });

  const courseIds = courses.map((c) => c.id);

  const [totalEnrollments, pendingSubmissions, recentEnrollments, wallet] = await Promise.all([
    db.enrollment.count({
      where: { courseId: { in: courseIds } },
    }),
    db.projectSubmission.count({
      where: {
        courseId: { in: courseIds },
        status: "SUBMITTED",
      },
    }),
    db.enrollment.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: { enrolledAt: "desc" },
      take: 5,
      include: {
        user: { select: { id: true, name: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
    }),
    db.wallet.findUnique({
      where: { userId },
      select: { balance: true },
    }),
  ]);

  return serializeDecimal({
    totalCourses: courses.length,
    publishedCourses: courses.filter((c) => c.status === "PUBLISHED").length,
    totalEnrollments,
    pendingSubmissions,
    recentEnrollments,
    walletBalance: Number(wallet?.balance ?? 0),
  });
}

export interface CourseWithPendingSubmissions {
  id: string;
  title: string;
  slug: string;
  pendingCount: number;
  totalSubmissions: number;
}

export async function getMyCoursesWithPendingSubmissions(): Promise<CourseWithPendingSubmissions[]> {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId },
    select: { id: true, title: true, slug: true },
    orderBy: { title: "asc" },
  });

  const submissions = await db.projectSubmission.groupBy({
    by: ["courseId", "status"],
    where: { courseId: { in: courses.map((c) => c.id) } },
    _count: { _all: true },
  });

  const byCourse = new Map<string, { pendingCount: number; totalCount: number }>();
  for (const row of submissions) {
    const entry = byCourse.get(row.courseId) ?? { pendingCount: 0, totalCount: 0 };
    entry.totalCount += row._count._all;
    if (row.status === "SUBMITTED" || row.status === "UNDER_REVIEW") {
      entry.pendingCount += row._count._all;
    }
    byCourse.set(row.courseId, entry);
  }

  return courses
    .map((c) => ({
      id: c.id,
      title: c.title,
      slug: c.slug,
      pendingCount: byCourse.get(c.id)?.pendingCount ?? 0,
      totalSubmissions: byCourse.get(c.id)?.totalCount ?? 0,
    }))
    .filter((c) => c.totalSubmissions > 0);
}

export interface MyBadgeStanding {
  points: number;
  maxAchievablePoints: number;
  titleKey: string | null;
  nextTier: { key: string; minPoints: number } | null;
  badges: {
    id: string;
    key: string;
    title: string;
    description: string;
    icon: string;
    points: number;
    metric: string;
    threshold: number;
    metricValue: number;
    earned: boolean;
    awardedAt: string | null;
  }[];
}

export async function getMyBadgeStanding(): Promise<MyBadgeStanding> {
  const { userId } = await requireInstructorSession();
  const standing = await getInstructorBadgeStanding(userId);
  const live = await Promise.all(
    standing.badges.map((b) => computeBadgeMetricValue(userId, b.metric))
  );
  const next = BADGE_TITLE_TIERS.find((t) => t.minPoints > standing.points) ?? null;
  return {
    points: standing.points,
    maxAchievablePoints: standing.maxAchievablePoints,
    titleKey: standing.titleKey,
    nextTier: next ? { key: next.key, minPoints: next.minPoints } : null,
    badges: standing.badges.map((b, i) => ({
      id: b.id,
      key: b.key,
      title: b.title,
      description: b.description,
      icon: b.icon,
      points: b.points,
      metric: b.metric,
      threshold: b.threshold,
      metricValue: live[i],
      earned: b.earned,
      awardedAt: b.awardedAt ? b.awardedAt.toISOString() : null,
    })),
  };
}
