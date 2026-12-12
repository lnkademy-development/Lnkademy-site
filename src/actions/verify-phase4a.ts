"use server";

import { generateSlug } from "@/lib/slug";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { requireDevActionAccess } from "@/lib/dev-access";

export interface SlugTest {
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export async function runSlugTests(): Promise<SlugTest[]> {
  await requireDevActionAccess("runSlugTests");
  const cases: [string, string][] = [
    ["Web Development & Design", "web-development-and-design"],
    ["C++ Programming", "c-plus-plus-programming"],
    ["100% Complete React", "100-percent-complete-react"],
    ["Node.js Fundamentals", "nodejs-fundamentals"],
    ["AI & Machine Learning", "ai-and-machine-learning"],
    ["الدوره العربيه", "الدوره-العربيه"],
    ["Hello World!", "hello-world"],
    ["  Spaced   Title  ", "spaced-title"],
    ["UPPERCASE", "uppercase"],
    ["   ", "untitled"],
  ];

  return cases.map(([input, expected]) => {
    const actual = generateSlug(input);
    return { input, expected, actual, passed: actual === expected };
  });
}

export interface AuthDenialTest {
  action: string;
  userRole: string | null;
  userId: string;
  courseInstructorId: string;
  allowed: boolean;
  passed: boolean;
}

export async function runAuthorizationDenialTests(): Promise<AuthDenialTest[]> {
  await requireDevActionAccess("runAuthorizationDenialTests");
  const admin = await db.user.findUnique({ where: { email: "admin@lnkademy.com" } });
  const instructor = await db.user.findUnique({ where: { email: "instructor@lnkademy.com" } });
  const student = await db.user.findUnique({ where: { email: "student@lnkademy.com" } });
  if (!admin || !instructor || !student) throw new Error("Seed users not found");

  const testCourse = await db.course.findFirst({ where: { instructorId: instructor.id } });
  if (!testCourse) throw new Error("No test course found — run seed first");

  const adminUser = await getUserWithRoles(admin.id);
  const instructorUser = await getUserWithRoles(instructor.id);
  const studentUser = await getUserWithRoles(student.id);

  const tests: { action: string; userLabel: string; user: typeof adminUser; scope?: { type: "COURSE"; id: string } }[] = [
    { action: "course.publish", userLabel: "instructor", user: instructorUser, scope: { type: "COURSE", id: testCourse.id } },
    { action: "course.publish", userLabel: "student", user: studentUser, scope: { type: "COURSE", id: testCourse.id } },
    { action: "course.unpublish", userLabel: "instructor", user: instructorUser, scope: { type: "COURSE", id: testCourse.id } },
    { action: "course.unpublish", userLabel: "student", user: studentUser, scope: { type: "COURSE", id: testCourse.id } },
    { action: "admin.settings.edit", userLabel: "instructor", user: instructorUser },
    { action: "admin.settings.edit", userLabel: "student", user: studentUser },
    { action: "admin.users.manage", userLabel: "instructor", user: instructorUser },
    { action: "admin.users.manage", userLabel: "student", user: studentUser },
    { action: "course.create", userLabel: "student", user: studentUser },
  ];

  return tests.map(({ action, userLabel, user, scope }) => {
    const allowed = can(user!, action as Parameters<typeof can>[1], scope);
    const expected = action.startsWith("admin.") ? userLabel === "admin" : false;
    return {
      action,
      userRole: userLabel,
      userId: user!.id,
      courseInstructorId: instructor.id,
      allowed,
      passed: !allowed,
    };
  });
}

export interface DraftVisibilityTest {
  courseSlug: string;
  status: string;
  instructorId: string;
  requestorRole: string;
  visible: boolean;
  passed: boolean;
}

export async function runDraftVisibilityTests(): Promise<DraftVisibilityTest[]> {
  await requireDevActionAccess("runDraftVisibilityTests");
  const draft = await db.course.findFirst({ where: { status: "DRAFT" } });
  if (!draft) throw new Error("No DRAFT course found — create one via createCourse first");

  const admin = await db.user.findUnique({ where: { email: "admin@lnkademy.com" } });
  const instructor = await db.user.findUnique({ where: { email: "instructor@lnkademy.com" } });
  const student = await db.user.findUnique({ where: { email: "student@lnkademy.com" } });
  if (!admin || !instructor || !student) throw new Error("Seed users not found");

  const adminUser = await getUserWithRoles(admin.id);
  const instructorUser = await getUserWithRoles(instructor.id);
  const studentUser = await getUserWithRoles(student.id);

  const cases: { user: typeof adminUser; role: string; expectedVisible: boolean }[] = [
    { user: adminUser, role: "admin", expectedVisible: true },
    { user: instructorUser, role: "instructor-owner", expectedVisible: draft.instructorId === instructor.id },
    { user: studentUser, role: "student", expectedVisible: false },
  ];

  return cases.map(({ user, role, expectedVisible }) => {
    const canSeeDraft = can(user!, "course.view.draft");
    const isOwner = draft.instructorId === user!.id;
    const visible = canSeeDraft || isOwner;
    return {
      courseSlug: draft.slug,
      status: draft.status,
      instructorId: draft.instructorId,
      requestorRole: role,
      visible,
      passed: visible === expectedVisible,
    };
  });
}
