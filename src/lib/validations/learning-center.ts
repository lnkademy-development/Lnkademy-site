import { z } from "zod";

export const learningProgramUpsertSchema = z.object({
  slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only"),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(2000),
  track: z.enum(["BEGINNER", "ADVANCED", "EXEMPT"]),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  isCore: z.boolean().default(true),
  thumbnailUrl: z.string().url().optional().or(z.literal("")),
  sortOrder: z.number().int().min(0),
});
export type LearningProgramUpsertInput = z.infer<typeof learningProgramUpsertSchema>;

export const learningProgramIdSchema = z.object({
  id: z.string().min(1),
});

export const learningModuleUpsertSchema = z.object({
  programId: z.string().min(1),
  title: z.string().min(1).max(200),
  isExemptSkippable: z.boolean(),
  sortOrder: z.number().int().min(0).default(0),
});
export type LearningModuleUpsertInput = z.infer<typeof learningModuleUpsertSchema>;

export const learningModuleUpdateSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  isExemptSkippable: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
export type LearningModuleUpdateInput = z.infer<typeof learningModuleUpdateSchema>;

export const learningModuleIdSchema = z.object({
  id: z.string().min(1),
});

export const learningLessonUpsertSchema = z.object({
  moduleId: z.string().min(1),
  title: z.string().min(1).max(200),
  type: z.enum(["VIDEO", "TEXT", "ATTACHMENT", "ASSIGNMENT", "QUIZ", "LIVE_SESSION", "REFLECTION"]),
  content: z.string().max(50000).optional(),
  videoUrl: z.string().url().optional().or(z.literal("")),
  videoDurationSec: z.number().int().min(0).optional(),
  externalUrl: z.string().url().optional().or(z.literal("")),
  isRequired: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});
export type LearningLessonUpsertInput = z.infer<typeof learningLessonUpsertSchema>;

export const learningLessonUpdateSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  type: z.enum(["VIDEO", "TEXT", "ATTACHMENT", "ASSIGNMENT", "QUIZ", "LIVE_SESSION", "REFLECTION"]).optional(),
  content: z.string().max(50000).optional(),
  videoUrl: z.string().url().optional().or(z.literal("")).optional(),
  videoDurationSec: z.number().int().min(0).optional(),
  externalUrl: z.string().url().optional().or(z.literal("")).optional(),
  isRequired: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});
export type LearningLessonUpdateInput = z.infer<typeof learningLessonUpdateSchema>;

export const learningLessonIdSchema = z.object({
  id: z.string().min(1),
});

export const hubWatchPingSchema = z.object({
  lessonId: z.string().min(1),
  currentPositionSec: z.number().min(0),
  durationSec: z.number().positive(),
});
export type HubWatchPingInput = z.infer<typeof hubWatchPingSchema>;

export const hubMarkCompleteSchema = z.object({
  lessonId: z.string().min(1),
});
export type HubMarkCompleteInput = z.infer<typeof hubMarkCompleteSchema>;
