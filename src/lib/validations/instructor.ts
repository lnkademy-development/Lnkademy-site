import { z } from "zod";

export const hubTeachingChannelSchema = z.enum([
  "PLATFORM",
  "ONLINE",
  "IN_PERSON",
  "CORPORATE",
  "NONE",
]);
export type HubTeachingChannel = z.infer<typeof hubTeachingChannelSchema>;

export const hubIntakeSchema = z.object({
  priorTeachingYears: z.number().int().min(0).max(60),
  priorTeachingDetail: z.string().max(1000).optional(),
  hasPriorCourseCreation: z.boolean(),
  priorCourseCreationDetail: z.string().max(1000).optional(),
  teachingChannel: hubTeachingChannelSchema,
  portfolioUrl: z.string().url().optional(),
  hasPriorStudentTraining: z.boolean(),
  priorStudentTrainingDetail: z.string().max(1000).optional(),
});
export type HubIntake = z.infer<typeof hubIntakeSchema>;

export const applyAsInstructorSchema = z.object({
  bio: z.string().min(50).max(2000),
  experience: z.string().max(1000).optional(),
  domains: z.array(z.string().min(1).max(100)).min(1).max(10),
  cvUrl: z.string().url().optional(),
  socialLinks: z
    .object({
      linkedin: z.string().url().optional(),
      twitter: z.string().url().optional(),
      website: z.string().url().optional(),
    })
    .optional(),
  hubIntake: hubIntakeSchema,
});

export const reviewInstructorApplicationSchema = z.object({
  applicationId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  rejectionReason: z.string().max(500).optional(),
  trackOverride: z.enum(["BEGINNER", "ADVANCED", "EXEMPT"]).optional(),
  trackOverrideReason: z.string().max(500).optional(),
});

export const updateInstructorHubPolicySchema = z.object({
  minYearsForAdvanced: z.number().int().min(0).max(60),
  priorTeachingRequiredForAdvanced: z.boolean(),
  courseCreationRequiredForAdvanced: z.boolean(),
  publishedCoursesForExempt: z.number().int().min(0).max(100),
});

export const appointAssistantSchema = z.object({
  userId: z.string().min(1),
  courseId: z.string().min(1),
  notes: z.string().max(500).optional(),
});

export const revokeAssistantSchema = z.object({
  roleAssignmentId: z.string().min(1),
});

export const createModuleSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1).max(200),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateModuleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const deleteModuleSchema = z.object({
  id: z.string().min(1),
});

export const createLessonSchema = z.object({
  moduleId: z.string().min(1),
  title: z.string().min(1).max(200),
  type: z.enum(["VIDEO", "TEXT", "ATTACHMENT", "ASSIGNMENT", "QUIZ"]).default("VIDEO"),
  content: z.string().max(50000).optional(),
  videoUrl: z.string().url().optional(),
  videoDurationSec: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPreview: z.boolean().default(false),
});

export const updateLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  type: z.enum(["VIDEO", "TEXT", "ATTACHMENT", "ASSIGNMENT", "QUIZ"]).optional(),
  content: z.string().max(50000).optional(),
  videoUrl: z.string().url().optional(),
  videoDurationSec: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isPreview: z.boolean().optional(),
});

export const deleteLessonSchema = z.object({
  id: z.string().min(1),
});

export const addAttachmentSchema = z.object({
  lessonId: z.string().min(1),
  fileName: z.string().min(1).max(255),
  fileUrl: z.string().url(),
  fileSize: z.number().int().min(0),
});

export const removeAttachmentSchema = z.object({
  id: z.string().min(1),
});

export const reorderModulesSchema = z.object({
  courseId: z.string().min(1),
  moduleIds: z.array(z.string().min(1)).min(1),
});

export const reorderLessonsSchema = z.object({
  moduleId: z.string().min(1),
  lessonIds: z.array(z.string().min(1)).min(1),
});

export type ApplyAsInstructorInput = z.infer<typeof applyAsInstructorSchema>;
export type ReviewInstructorApplicationInput = z.infer<typeof reviewInstructorApplicationSchema>;
export type UpdateInstructorHubPolicyInput = z.infer<typeof updateInstructorHubPolicySchema>;
export type AppointAssistantInput = z.infer<typeof appointAssistantSchema>;
export type RevokeAssistantInput = z.infer<typeof revokeAssistantSchema>;
export type CreateModuleInput = z.infer<typeof createModuleSchema>;
export type UpdateModuleInput = z.infer<typeof updateModuleSchema>;
export type CreateLessonInput = z.infer<typeof createLessonSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;
