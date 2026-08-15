"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hasRole, getUserWithRoles } from "@/lib/authorization";
import { createNotification } from "@/lib/services/notification";
import { createAuditLog } from "@/lib/services/audit";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { calculatePromoPackagePrice, getActiveValidityTiers } from "@/lib/services/promo-pricing";
import {
  purchasePromoCodeSchema,
  type PurchasePromoCodeInput,
} from "@/lib/validations/financial-policy";

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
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

export async function calculatePromoPrice(input: {
  courseId: string;
  validityTierId: string;
  studentCount: number;
}) {
  const { userId } = await requireInstructorSession();
  await assertInstructorCourseOwner(input.courseId, userId);

  const course = await db.course.findUnique({
    where: { id: input.courseId },
    include: {
      modules: {
        include: { lessons: { select: { videoDurationSec: true } } },
      },
    },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const totalSeconds = course.modules.reduce(
    (sum, m) => sum + m.lessons.reduce((s, l) => s + (l.videoDurationSec ?? 0), 0),
    0
  );
  const courseHours = Math.max(1, Math.round(totalSeconds / 3600));

  return calculatePromoPackagePrice({
    courseHours,
    studentCount: input.studentCount,
    validityTierId: input.validityTierId,
  });
}

export async function createPromoPurchaseRequest(input: PurchasePromoCodeInput) {
  if (!(await isFeatureEnabled("promo_codes"))) {
    throw new Error("CONFLICT: Promo code packages are currently disabled");
  }
  const { userId } = await requireInstructorSession();
  const parsed = purchasePromoCodeSchema.parse(input);
  await assertInstructorCourseOwner(parsed.courseId, userId);

  const course = await db.course.findUnique({
    where: { id: parsed.courseId },
    include: {
      modules: {
        include: { lessons: { select: { videoDurationSec: true } } },
      },
    },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const totalSeconds = course.modules.reduce(
    (sum, m) => sum + m.lessons.reduce((s, l) => s + (l.videoDurationSec ?? 0), 0),
    0
  );
  const courseHours = Math.max(1, Math.round(totalSeconds / 3600));

  const pricing = await calculatePromoPackagePrice({
    courseHours,
    studentCount: parsed.studentCount,
    validityTierId: parsed.validityTierId,
  });

  const existing = await db.promoCode.findUnique({ where: { code: parsed.proposedCode } });
  if (existing) throw new Error("CONFLICT: Proposed promo code is already taken");

  const purchase = await db.promoCodePurchase.create({
    data: {
      instructorId: userId,
      courseId: parsed.courseId,
      validityTierId: parsed.validityTierId,
      studentCount: parsed.studentCount,
      courseHours,
      packagePrice: pricing.packagePrice,
      proposedCode: parsed.proposedCode,
      status: "PENDING_APPROVAL",
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "promo.purchase.request",
    targetType: "PromoCodePurchase",
    targetId: purchase.id,
    details: { courseId: parsed.courseId, price: pricing.packagePrice, code: parsed.proposedCode },
  });

  return { id: purchase.id, price: pricing.packagePrice };
}

export async function getMyPromoPurchases() {
  const { userId } = await requireInstructorSession();

  const purchases = await db.promoCodePurchase.findMany({
    where: { instructorId: userId },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      validityTier: { select: { id: true, label: true, months: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return purchases.map((p) => ({
    ...p,
    packagePrice: Number(p.packagePrice),
  }));
}

export async function getMyCoursesForPromo() {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      slug: true,
      price: true,
      modules: {
        select: {
          lessons: { select: { videoDurationSec: true } },
        },
      },
    },
    orderBy: { title: "asc" },
  });

  return courses.map((c) => {
    const totalSeconds = c.modules.reduce(
      (sum, m) => sum + m.lessons.reduce((s, l) => s + (l.videoDurationSec ?? 0), 0),
      0
    );
    return {
      id: c.id,
      title: c.title,
      slug: c.slug,
      price: Number(c.price),
      hours: Math.max(1, Math.round(totalSeconds / 3600)),
    };
  });
}

export async function getActiveTiers() {
  return getActiveValidityTiers();
}
