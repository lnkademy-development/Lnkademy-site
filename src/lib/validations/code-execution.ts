import { z } from "zod";

export const runCodeExerciseSchema = z.object({
  lessonId: z.string().min(1),
  code: z.string().min(1).max(20000),
});
export type RunCodeExerciseInput = z.infer<typeof runCodeExerciseSchema>;
