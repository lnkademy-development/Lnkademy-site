"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import {
  createRubricCriterionSchema,
  updateRubricCriterionSchema,
  deleteRubricCriterionSchema,
} from "@/lib/validations/submission";

// ─── Helpers ───────────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "rubric.manage")) throw new Error("FORBIDDEN: Instructor/admin role required");
  return { userId: session.user.id, user };
}

// ─── Get Rubric for Course ─────────────────────────────

export async function getRubric(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.rubricCriterion.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
  });
}

// ─── Create Criterion ──────────────────────────────────

export async function createCriterion(input: {
  courseId: string;
  title: string;
  maxScore?: number;
  type?: "NUMERIC" | "PASS_FAIL" | "TEXT";
  required?: boolean;
  sortOrder?: number;
}) {
  const { userId } = await requireInstructorSession();
  const parsed = createRubricCriterionSchema.parse(input);

  const course = await db.course.findUnique({
    where: { id: parsed.courseId },
    select: { id: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId) {
    const user = await getUserWithRoles(userId);
    if (!user || !can(user, "admin.settings.edit")) {
      throw new Error("FORBIDDEN: Must be course instructor or admin");
    }
  }

  const criterion = await db.rubricCriterion.create({
    data: {
      courseId: parsed.courseId,
      title: parsed.title,
      maxScore: parsed.maxScore ?? 5,
      type: parsed.type,
      required: parsed.required,
      sortOrder: parsed.sortOrder ?? 0,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "rubric.criterion.create",
    targetType: "RubricCriterion",
    targetId: criterion.id,
    details: {
      courseId: parsed.courseId,
      title: parsed.title,
      type: criterion.type,
      required: criterion.required,
    },
  });

  return criterion;
}

// ─── Update Criterion ──────────────────────────────────

export async function updateCriterion(input: {
  id: string;
  title?: string;
  maxScore?: number;
  type?: "NUMERIC" | "PASS_FAIL" | "TEXT";
  required?: boolean;
  sortOrder?: number;
}) {
  const { userId } = await requireInstructorSession();
  const parsed = updateRubricCriterionSchema.parse(input);

  const existing = await db.rubricCriterion.findUnique({
    where: { id: parsed.id },
    select: { id: true, courseId: true },
  });
  if (!existing) throw new Error("NOT_FOUND: Criterion not found");

  const course = await db.course.findUnique({
    where: { id: existing.courseId },
    select: { instructorId: true },
  });
  if (course?.instructorId !== userId) {
    const user = await getUserWithRoles(userId);
    if (!user || !can(user, "admin.settings.edit")) {
      throw new Error("FORBIDDEN: Must be course instructor or admin");
    }
  }

  const updated = await db.rubricCriterion.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.maxScore !== undefined && { maxScore: parsed.maxScore }),
      ...(parsed.type !== undefined && { type: parsed.type }),
      ...(parsed.required !== undefined && { required: parsed.required }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "rubric.criterion.update",
    targetType: "RubricCriterion",
    targetId: parsed.id,
    details: { courseId: existing.courseId },
  });

  return updated;
}

// ─── Delete Criterion ──────────────────────────────────

export async function deleteCriterion(input: { id: string }) {
  const { userId } = await requireInstructorSession();
  const parsed = deleteRubricCriterionSchema.parse(input);

  const existing = await db.rubricCriterion.findUnique({
    where: { id: parsed.id },
    select: { id: true, courseId: true },
  });
  if (!existing) throw new Error("NOT_FOUND: Criterion not found");

  const course = await db.course.findUnique({
    where: { id: existing.courseId },
    select: { instructorId: true },
  });
  if (course?.instructorId !== userId) {
    const user = await getUserWithRoles(userId);
    if (!user || !can(user, "admin.settings.edit")) {
      throw new Error("FORBIDDEN: Must be course instructor or admin");
    }
  }

  await db.rubricCriterion.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "rubric.criterion.delete",
    targetType: "RubricCriterion",
    targetId: parsed.id,
    details: { courseId: existing.courseId },
  });

  return { deleted: true };
}
