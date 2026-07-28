import { z } from "zod";

export const submitProjectSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  submissionUrl: z.string().url(),
});

export const createReviewSchema = z.object({
  submissionId: z.string().min(1),
  rubricScores: z.record(z.string(), z.number().min(1).max(10)),
  feedback: z.string().min(1).max(5000),
});

export const assignReviewersSchema = z.object({
  submissionId: z.string().min(1),
  reviewerIds: z.array(z.string().min(1)).min(1).max(5),
});

export const createRubricCriterionSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().min(1).max(100),
  maxScore: z.number().int().min(1).max(10).default(5),
  sortOrder: z.number().int().min(0).default(0),
});

export const updateRubricCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(100).optional(),
  maxScore: z.number().int().min(1).max(10).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const deleteRubricCriterionSchema = z.object({
  id: z.string().min(1),
});

export type SubmitProjectInput = z.infer<typeof submitProjectSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type AssignReviewersInput = z.infer<typeof assignReviewersSchema>;
export type CreateRubricCriterionInput = z.infer<typeof createRubricCriterionSchema>;
export type UpdateRubricCriterionInput = z.infer<typeof updateRubricCriterionSchema>;
export type DeleteRubricCriterionInput = z.infer<typeof deleteRubricCriterionSchema>;
