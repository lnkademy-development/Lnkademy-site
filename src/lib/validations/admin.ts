import { z } from "zod";
import { ADMIN_PAGES } from "@/lib/permissions";

export const updateUserRoleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum([
    "STUDENT",
    "INSTRUCTOR",
    "INSTRUCTOR_ASSOCIATE",
    "AFFILIATE",
    "VOLUNTEER",
    "COMMITTEE_HEAD",
    "COMMITTEE_VICE_HEAD",
    "HEAD_OF_VOLUNTEERS",
    "ADMIN",
    "SUPER_ADMIN",
  ]),
  scopeType: z.enum(["GLOBAL", "COURSE", "COMMITTEE"]).default("GLOBAL"),
  scopeId: z.string().min(1).nullable().optional(),
  notes: z.string().max(500).optional(),
});

export const revokeUserRoleSchema = z.object({
  roleAssignmentId: z.string().min(1),
});

export const updatePlatformSettingSchema = z.object({
  key: z.string().min(1),
  value: z.string(),
  valueType: z.enum(["NUMBER", "BOOLEAN", "STRING", "JSON"]),
  description: z.string().min(1),
});

export const reviewInstructorApplicationSchema = z.object({
  userId: z.string().min(1),
  approved: z.boolean(),
  notes: z.string().max(500).optional(),
});

export const reviewCourseSchema = z.object({
  courseId: z.string().min(1),
  approved: z.boolean(),
  notes: z.string().max(500).optional(),
});

export const inviteAdminSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  pages: z.array(z.string()).max(ADMIN_PAGES.length),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UpdatePlatformSettingInput = z.infer<typeof updatePlatformSettingSchema>;
export type InviteAdminInput = z.infer<typeof inviteAdminSchema>;
