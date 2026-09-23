import { z } from "zod";

// ─── Category ─────────────────────────────────────────

export const createCategorySchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  icon: z.string().max(50).nullable().optional(),
  parentId: z.string().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateCategorySchema = createCategorySchema.partial().extend({
  id: z.string().min(1),
});

export const reorderCategoriesSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().min(1),
      sortOrder: z.number().int().min(0),
    })
  ),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

// ─── Course ────────────────────────────────────────────

export const courseFaqSchema = z
  .object({
    question: z.string().min(1).max(500),
    answer: z.string().min(1).max(2000),
  })
  .strict();

export const createCourseSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(200),
  description: z.string().min(10, "Description must be at least 10 characters"),
  categoryId: z.string().min(1, "Invalid category"),
  price: z.number().min(0, "Price cannot be negative").nullable(),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  language: z.enum(["EN", "AR"]),
  thumbnailUrl: z.string().url().nullable().optional(),
  previewVideoUrl: z.string().url().nullable().optional(),
  learningOutcomes: z.array(z.string().min(1).max(500)).max(50).optional(),
  prerequisites: z.string().max(2000).optional(),
  targetAudience: z.string().max(2000).optional(),
  estimatedHours: z.number().int().positive().max(10000).nullable().optional(),
  certificateAvailable: z.boolean().optional(),
  tags: z.array(z.string().min(1).max(40)).max(20).optional(),
  faqs: z.array(courseFaqSchema).max(20).optional(),
});

export const updateCourseSchema = createCourseSchema.partial().extend({
  id: z.string().min(1),
  aiAssistantEnabled: z.boolean().optional(),
  communityEnabled: z.boolean().optional(),
  certificateIncludeInstructorLogo: z.boolean().optional(),
  certificateIncludeOrganizationLogo: z.boolean().optional(),
  certificateLogoKey: z.string().min(1).max(512).nullable().optional(),
});

export const createModuleSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1, "Title is required").max(200),
  sortOrder: z.number().int().min(0),
});

export const createLessonSchema = z.object({
  moduleId: z.string().min(1),
  title: z.string().min(1, "Title is required").max(200),
  type: z.enum(["VIDEO", "TEXT", "ATTACHMENT", "ASSIGNMENT", "QUIZ", "CODE_EXERCISE"]),
  content: z.string().nullable().optional(),
  videoUrl: z.string().url().nullable().optional(),
  videoDurationSec: z.number().int().positive().nullable().optional(),
  bunnyVideoId: z.string().nullable().optional(),
  bunnyUploadStatus: z.string().nullable().optional(),
  sortOrder: z.number().int().min(0),
  isPreview: z.boolean().default(false),
});

export const updateLessonSchema = createLessonSchema.partial().extend({
  id: z.string().min(1),
});

export const publishCourseSchema = z.object({
  courseId: z.string().min(1),
});

export const unpublishCourseSchema = z.object({
  courseId: z.string().min(1),
  reason: z.string().max(500).optional(),
});

export const submitForReviewSchema = z.object({
  courseId: z.string().min(1),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type CreateModuleInput = z.infer<typeof createModuleSchema>;
export type CreateLessonInput = z.infer<typeof createLessonSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;
