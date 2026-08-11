import {
  quizDefinitionSchema,
  type QuizDefinition,
  type QuizQuestion,
  type QuizAnswerInput,
} from "@/lib/validations/quiz";

export type QuizStatus = "PASSED" | "FAILED" | "PENDING_REVIEW";

export interface GradedResult {
  autoScore: number;
  manualRequired: boolean;
  totalPoints: number;
  autoGraded: number;
  manualPending: number;
}

export function parseQuizDefinition(raw: unknown): QuizDefinition {
  return quizDefinitionSchema.parse(raw);
}

export function isAutoGraded(question: QuizQuestion): boolean {
  return question.type !== "SHORT_ANSWER";
}

export function gradeAutoQuestion(
  question: QuizQuestion,
  answer: QuizAnswerInput | undefined,
): number {
  if (question.type === "SHORT_ANSWER" || !answer) return 0;
  const correct = question.correctIndices?.slice().sort().join(",") ?? "";
  if (!correct) return 0;
  const selected = answer.selectedIndices ?? [];
  if (selected.length === 0) return 0;
  const given = selected.slice().sort().join(",");
  return correct === given ? question.points : 0;
}

export function gradeQuizSubmission(
  definition: QuizDefinition,
  answers: QuizAnswerInput[],
): GradedResult {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  let autoScore = 0;
  let totalPoints = 0;
  let autoGraded = 0;
  let manualPending = 0;

  for (const question of definition.questions) {
    totalPoints += question.points;
    if (isAutoGraded(question)) {
      autoGraded += 1;
      autoScore += gradeAutoQuestion(question, answerMap.get(question.id));
    } else {
      manualPending += 1;
    }
  }

  return {
    autoScore,
    manualRequired: manualPending > 0,
    totalPoints,
    autoGraded,
    manualPending,
  };
}

export function computeGradePercent(totalScore: number, totalPoints: number): number {
  if (totalPoints <= 0) return 0;
  return Math.round((totalScore / totalPoints) * 100);
}

export function decideFinalStatus(
  gradePercent: number,
  passPercent: number,
  manualRequired: boolean,
  manualPending: boolean,
): QuizStatus {
  if (manualRequired && manualPending) return "PENDING_REVIEW";
  return gradePercent >= passPercent ? "PASSED" : "FAILED";
}
