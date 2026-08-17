import { z } from "zod";

export const submitProjectSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().min(1).optional(),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  submissionUrl: z.string().url(),
});

export const updateSubmissionSchema = z.object({
  submissionId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  submissionUrl: z.string().url(),
});

export const rubricAnswerSchema = z.union([
  z.number(),
  z.string().min(1).max(5000),
]);

export const createReviewSchema = z.object({
  submissionId: z.string().min(1),
  rubricScores: z.record(z.string(), rubricAnswerSchema),
  feedback: z.string().max(5000),
});

export const assignReviewersSchema = z.object({
  submissionId: z.string().min(1),
  reviewerIds: z.array(z.string().min(1)).min(1).max(10),
});

export const criterionTypeSchema = z.enum(["NUMERIC", "PASS_FAIL", "TEXT"]);

export const createRubricCriterionSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().min(1).optional(),
  title: z.string().min(1).max(100),
  maxScore: z.number().int().min(1).max(10).default(5),
  type: criterionTypeSchema.default("NUMERIC"),
  required: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateRubricCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(100).optional(),
  maxScore: z.number().int().min(1).max(10).optional(),
  type: criterionTypeSchema.optional(),
  required: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const deleteRubricCriterionSchema = z.object({
  id: z.string().min(1),
});

export const peerReviewEligibilitySchema = z.enum(["ANY_ENROLLED", "CAPSTONE_SUBMITTED"]);

export const updateReviewConfigSchema = z.object({
  courseId: z.string().min(1),
  minReviews: z.number().int().min(1).max(10),
  anonymous: z.boolean(),
  deadlineDays: z.number().int().min(1).max(90).nullable(),
  minFeedbackLength: z.number().int().min(0).max(5000),
  eligibility: peerReviewEligibilitySchema,
});

export const reportReviewSchema = z.object({
  reviewId: z.string().min(1),
  reason: z.string().min(5).max(1000),
});

export const resolveReviewReportSchema = z.object({
  reviewId: z.string().min(1),
});

export type SubmitProjectInput = z.infer<typeof submitProjectSchema>;
export type UpdateSubmissionInput = z.infer<typeof updateSubmissionSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type AssignReviewersInput = z.infer<typeof assignReviewersSchema>;
export type CreateRubricCriterionInput = z.infer<typeof createRubricCriterionSchema>;
export type UpdateRubricCriterionInput = z.infer<typeof updateRubricCriterionSchema>;
export type DeleteRubricCriterionInput = z.infer<typeof deleteRubricCriterionSchema>;
export type UpdateReviewConfigInput = z.infer<typeof updateReviewConfigSchema>;
export type ReportReviewInput = z.infer<typeof reportReviewSchema>;
export type ResolveReviewReportInput = z.infer<typeof resolveReviewReportSchema>;
