import { z } from "zod";

export const quizOptionSchema = z.object({
  id: z.string().min(1).max(40),
  text: z.string().min(1).max(500),
});

export const quizQuestionSchema = z
  .object({
    id: z.string().min(1).max(40),
    type: z.enum(["MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"]),
    text: z.string().min(1).max(2000),
    points: z.number().int().min(0).max(1000).default(1),
    options: z.array(quizOptionSchema).min(2).max(10).optional(),
    correctIndices: z.array(z.number().int().min(0)).optional(),
    maxLength: z.number().int().min(1).max(5000).optional(),
  })
  .refine(
    (q) => {
      if (q.type === "SHORT_ANSWER") return true;
      if (!q.options || !q.correctIndices || q.correctIndices.length === 0) return false;
      const maxIdx = q.options.length - 1;
      return q.correctIndices.every((i) => i >= 0 && i <= maxIdx);
    },
    { message: "INVALID_OPTION_INDEX" },
  )
  .refine(
    (q) => {
      if (q.type !== "SHORT_ANSWER") return true;
      return q.maxLength !== undefined && q.maxLength >= 1;
    },
    { message: "INVALID_MAX_LENGTH" },
  );

export const quizDefinitionSchema = z.object({
  passPercent: z.number().int().min(1).max(100).default(60),
  maxAttempts: z.number().int().min(1).max(100).nullable().default(null),
  questions: z.array(quizQuestionSchema).min(1).max(100),
});

export const quizAnswerSchema = z.object({
  questionId: z.string().min(1).max(40),
  selectedIndices: z.array(z.number().int().min(0)).optional(),
  text: z.string().max(5000).optional(),
});

export const submitQuizSchema = z.object({
  lessonId: z.string().min(1),
  answers: z.array(quizAnswerSchema).min(1),
});

export const quizReviewSchema = z.object({
  attemptId: z.string().min(1),
  scores: z.array(
    z.object({
      questionId: z.string().min(1).max(40),
      score: z.number().int().min(0).max(1000),
    }),
  ).min(1),
});

export type QuizDefinition = z.infer<typeof quizDefinitionSchema>;
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type QuizAnswerInput = z.infer<typeof quizAnswerSchema>;
export type SubmitQuizInput = z.infer<typeof submitQuizSchema>;
export type QuizReviewInput = z.infer<typeof quizReviewSchema>;
