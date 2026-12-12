"use server";

import { can, getUserWithRoles } from "@/lib/authorization";
import { requireDevActionAccess } from "@/lib/dev-access";

export async function testStudentBlockedFromAdmin(
  studentUserId: string
): Promise<{ allowed: boolean; action: string; reason: string }> {
  // Target id is test data, never the acting identity.
  await requireDevActionAccess("testStudentBlockedFromAdmin");
  const user = await getUserWithRoles(studentUserId);
  const result = can(user, "admin.settings.edit");
  return {
    allowed: result,
    action: "admin.settings.edit",
    reason: result
      ? "UNEXPECTED: student should be denied admin.settings.edit"
      : "CORRECT: student denied admin.settings.edit (server-side)",
  };
}

export async function testInstructorBlockedFromAdmin(
  instructorUserId: string
): Promise<{ allowed: boolean; action: string; reason: string }> {
  await requireDevActionAccess("testInstructorBlockedFromAdmin");
  const user = await getUserWithRoles(instructorUserId);
  const result = can(user, "admin.settings.edit");
  return {
    allowed: result,
    action: "admin.settings.edit",
    reason: result
      ? "UNEXPECTED: instructor should be denied admin.settings.edit"
      : "CORRECT: instructor denied admin.settings.edit (server-side)",
  };
}
