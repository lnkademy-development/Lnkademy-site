import { z } from "zod";

export const createGoalSchema = z.object({
  goalType: z.enum(["COMPLETE_COURSE", "STUDY_MINUTES_WEEKLY", "COMPLETE_LESSONS"]),
  title: z.string().min(1).max(200),
  courseId: z.string().min(1).optional(),
  targetDate: z.string().datetime().optional(),
  targetValue: z.number().int().positive().default(1),
});

export const updateGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  targetDate: z.string().datetime().optional(),
  targetValue: z.number().int().positive().optional(),
});

export const deleteGoalSchema = z.object({
  id: z.string().min(1),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
