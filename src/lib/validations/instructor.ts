import { z } from "zod";
import { nonFileDynamicFormFieldSchema } from "@/lib/validations/dynamic-forms";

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
  hubIntake: z.record(z.string(), z.unknown()),
});

export const instructorIntakeConfigSchema = z.object({
  fields: nonFileDynamicFormFieldSchema
    .array()
    .max(50)
    .refine(
      (fields) => new Set(fields.map((f) => f.id)).size === fields.length,
      "Each intake question must have a unique id"
    ),
});
export type InstructorIntakeConfigInput = z.infer<typeof instructorIntakeConfigSchema>;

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

export const storageUrlSchema = z.string().refine(
  (v) => v.startsWith("/api/storage/signed?key=") || /^https?:\/\//.test(v),
  "Must be a valid storage or http(s) URL"
);

export const codeExerciseLanguageSchema = z.enum(["javascript", "python"]);

export const codeExerciseSchema = z.object({
  language: codeExerciseLanguageSchema.default("javascript"),
  instructions: z.string().max(30000).default(""),
  starterCode: z.string().max(20000).default(""),
  expectedOutput: z.string().max(20000).optional(),
});
export type CodeExercise = z.infer<typeof codeExerciseSchema>;

export const assignmentSchema = z.object({
  submissionRequirements: z.string().max(30000).optional(),
  dueDate: z.string().max(40).optional(),
  gradingNotes: z.string().max(10000).optional(),
});
export type AssignmentConfig = z.infer<typeof assignmentSchema>;

export const peerReviewConfigValidationSchema = z.object({
  minReviews: z.number().int().min(1).max(10).default(3),
  anonymous: z.boolean().default(false),
  deadlineDays: z.number().int().min(1).max(90).nullable().default(null),
  minFeedbackLength: z.number().int().min(0).max(5000).default(1),
  eligibility: z.enum(["ANY_ENROLLED", "CAPSTONE_SUBMITTED"]).default("ANY_ENROLLED"),
  isRequiredForCompletion: z.boolean().default(true),
  linkedAssignmentLessonId: z.string().min(1).nullable().default(null),
});
export type PeerReviewConfigData = z.infer<typeof peerReviewConfigValidationSchema>;

export const lessonTypeSchema = z.enum([
  "VIDEO",
  "TEXT",
  "ATTACHMENT",
  "ASSIGNMENT",
  "QUIZ",
  "CODE_EXERCISE",
  "PEER_REVIEW",
]);

export const createLessonSchema = z.object({
  moduleId: z.string().min(1),
  title: z.string().min(1).max(200),
  type: lessonTypeSchema.default("VIDEO"),
  content: z.string().max(50000).optional(),
  videoUrl: storageUrlSchema.optional(),
  videoDurationSec: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).default(0),
  isPreview: z.boolean().default(false),
  videoTranscript: z.string().max(100000).optional(),
  bunnyVideoId: z.string().nullable().optional(),
  bunnyUploadStatus: z.string().nullable().optional(),
  codeExercise: codeExerciseSchema.optional(),
  assignment: assignmentSchema.optional(),
  peerReview: peerReviewConfigValidationSchema.optional(),
});

export const updateLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  type: lessonTypeSchema.optional(),
  content: z.string().max(50000).optional(),
  videoUrl: storageUrlSchema.optional(),
  videoDurationSec: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isPreview: z.boolean().optional(),
  videoTranscript: z.string().max(100000).optional(),
  bunnyVideoId: z.string().nullable().optional(),
  bunnyUploadStatus: z.string().nullable().optional(),
  codeExercise: codeExerciseSchema.optional(),
  assignment: assignmentSchema.optional(),
  peerReview: peerReviewConfigValidationSchema.optional(),
});

export const deleteLessonSchema = z.object({
  id: z.string().min(1),
});

export const addAttachmentSchema = z.object({
  lessonId: z.string().min(1),
  fileName: z.string().min(1).max(255),
  fileUrl: storageUrlSchema,
  fileSize: z.number().int().min(0),
  description: z.string().max(2000).optional(),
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
