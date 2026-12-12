"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { issueCourseCertificate } from "@/lib/certificates/issue-course-certificate";
import { enqueueRecommendationRecompute } from "@/lib/queue";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  quizDefinitionSchema,
  submitQuizSchema,
  quizReviewSchema,
  type QuizDefinition,
  type QuizAnswerInput,
} from "@/lib/validations/quiz";
import {
  parseQuizDefinition,
  gradeQuizSubmission,
  computeGradePercent,
  decideFinalStatus,
} from "@/lib/services/quiz-grading";

const quizRateLimitKey = "quizSubmit";

async function requireQuizSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user;
}

async function loadQuizLesson(lessonId: string) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      type: true,
      title: true,
      quiz: true,
      module: { select: { courseId: true } },
    },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  return lesson;
}

function toDefinition(raw: unknown): QuizDefinition {
  const def = quizDefinitionSchema.safeParse(raw);
  if (!def.success) throw new Error("CONFLICT: Quiz definition is invalid or not configured");
  return def.data;
}

async function tryIssueCertificate(userId: string, courseId: string) {
  try {
    const result = await issueCourseCertificate({ userId, courseId });
    if (result.issued) {
      enqueueRecommendationRecompute(userId).catch(console.error);
      const course = await db.course.findUnique({
        where: { id: courseId },
        select: { instructorId: true },
      });
      if (course) recomputeInstructorBadges(course.instructorId).catch(console.error);
    }
  } catch {
    // best-effort
  }
}

async function markQuizLessonComplete(userId: string, lessonId: string, courseId: string) {
  await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: { completed: true, completedAt: new Date(), lastPingAt: new Date() },
    create: {
      userId,
      lessonId,
      completed: true,
      completedAt: new Date(),
      watchedDurationSec: 0,
    },
  });
  await createAuditLog({
    actorUserId: userId,
    action: "quiz.passed",
    targetType: "Lesson",
    targetId: lessonId,
    details: { courseId },
  });
  await tryIssueCertificate(userId, courseId);
}

function findOpenEndedQuestionIds(definition: QuizDefinition): string[] {
  return definition.questions.filter((q) => q.type === "SHORT_ANSWER").map((q) => q.id);
}

// ─── Student: Submit Quiz Attempt ──────────────────────

export async function submitQuizAttempt(input: {
  lessonId: string;
  answers: QuizAnswerInput[];
}) {
  const parsed = submitQuizSchema.parse(input);
  const user = await requireQuizSession();

  const lesson = await loadQuizLesson(parsed.lessonId);
  if (lesson.type !== "QUIZ") throw new Error("CONFLICT: Lesson is not a quiz");

  const course = await db.course.findUnique({
    where: { id: lesson.module.courseId },
    select: { id: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const { allowed } = await checkRateLimit(`${quizRateLimitKey}:${user.id}`, RATE_LIMITS.QUIZ_SUBMIT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many quiz submissions. Please wait.");

  const enrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: { userId: user.id, courseId: course.id },
    },
    select: { id: true, status: true },
  });
  if (!enrollment || enrollment.status !== "ACTIVE") {
    throw new Error("FORBIDDEN: You must be enrolled in this course");
  }

  const definition = toDefinition(lesson.quiz);

  const attemptsCount = await db.quizAttempt.count({
    where: { userId: user.id, lessonId: lesson.id },
  });
  if (definition.maxAttempts !== null && attemptsCount >= definition.maxAttempts) {
    throw new Error("MAX_ATTEMPTS: Quiz attempt limit reached");
  }

  const graded = gradeQuizSubmission(definition, parsed.answers);

  const manualQuestions = findOpenEndedQuestionIds(definition);
  const manualPending = manualQuestions.length > 0;
  const status = manualPending
    ? "PENDING_REVIEW"
    : decideFinalStatus(
        computeGradePercent(graded.autoScore, graded.totalPoints),
        definition.passPercent,
        false,
        false,
      );

  const snapshot = definition.questions.map((q) => ({ id: q.id, type: q.type }));
  const attempt = await db.quizAttempt.create({
    data: {
      userId: user.id,
      lessonId: lesson.id,
      answers: parsed.answers as unknown as object,
      autoScore: graded.autoScore,
      manualScore: 0,
      totalScore: graded.autoScore,
      totalPoints: graded.totalPoints,
      gradePercent: computeGradePercent(graded.autoScore, graded.totalPoints),
      passed: status === "PASSED",
      status,
      attemptNumber: attemptsCount + 1,
      ...(manualPending ? { manualScore: 0 } : {}),
    },
  });

  await createAuditLog({
    actorUserId: user.id,
    action: "quiz.attempt",
    targetType: "QuizAttempt",
    targetId: attempt.id,
    details: {
      courseId: course.id,
      lessonId: lesson.id,
      attemptNumber: attempt.attemptNumber,
      autoScore: attempt.autoScore,
      totalPoints: attempt.totalPoints,
      status,
      manualQuestions: manualQuestions.length,
    },
  });

  if (status === "PASSED") {
    await markQuizLessonComplete(user.id, lesson.id, course.id);
  }

  return {
    attemptId: attempt.id,
    attemptNumber: attempt.attemptNumber,
    status,
    autoScore: attempt.autoScore,
    manualScore: attempt.manualScore,
    totalScore: attempt.totalScore,
    totalPoints: attempt.totalPoints,
    gradePercent: attempt.gradePercent,
    passed: attempt.passed,
    manualPending,
    snapshot,
  };
}

// ─── Student: Latest attempt for the player ────────────

export async function getMyLatestQuizAttempt(lessonId: string) {
  const user = await requireQuizSession();
  const attempt = await db.quizAttempt.findFirst({
    where: { userId: user.id, lessonId },
    orderBy: { attemptNumber: "desc" },
    select: {
      id: true,
      attemptNumber: true,
      status: true,
      autoScore: true,
      manualScore: true,
      totalScore: true,
      totalPoints: true,
      gradePercent: true,
      passed: true,
      reviewedAt: true,
    },
  });
  return attempt;
}

// ─── Instructor: List pending-review attempts ──────────

export async function getQuizReviewQueue(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  const isOwner = course.instructorId === user.id;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");

  const quizLessons = await db.lesson.findMany({
    where: { module: { courseId }, type: "QUIZ" },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      title: true,
      quiz: true,
      module: { select: { id: true, title: true } },
      quizAttempts: {
        where: { status: "PENDING_REVIEW" },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          attemptNumber: true,
          autoScore: true,
          manualScore: true,
          totalScore: true,
          totalPoints: true,
          answers: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  return quizLessons.map((l) => ({
    lessonId: l.id,
    lessonTitle: l.title,
    moduleTitle: l.module.title,
    definition: toDefinition(l.quiz),
    attempts: l.quizAttempts,
  }));
}

// ─── Instructor: Grade a pending attempt ───────────────

export async function reviewQuizAttempt(input: { attemptId: string; scores: { questionId: string; score: number }[] }) {
  const parsed = quizReviewSchema.parse(input);
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  const attempt = await db.quizAttempt.findUnique({
    where: { id: parsed.attemptId },
    select: {
      id: true,
      status: true,
      userId: true,
      lessonId: true,
      autoScore: true,
      totalPoints: true,
      lesson: {
        select: {
          quiz: true,
          title: true,
          module: { select: { courseId: true, course: { select: { instructorId: true } } } },
        },
      },
    },
  });
  if (!attempt) throw new Error("NOT_FOUND: Attempt not found");
  if (attempt.status !== "PENDING_REVIEW") {
    throw new Error("CONFLICT: Attempt is not awaiting review");
  }

  const isOwner = attempt.lesson.module.course.instructorId === user.id;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");

  const { allowed } = await checkRateLimit(`quizReview:${user.id}`, RATE_LIMITS.QUIZ_REVIEW);
  if (!allowed) throw new Error("RATE_LIMITED: Too many quiz reviews. Please wait.");

  const definition = toDefinition(attempt.lesson.quiz);
  const manualQuestions = definition.questions.filter((q) => q.type === "SHORT_ANSWER");
  const scoreMap = new Map(parsed.scores.map((s) => [s.questionId, s.score]));

  let manualScore = 0;
  for (const q of manualQuestions) {
    const score = scoreMap.get(q.id);
    if (score === undefined) throw new Error("CONFLICT: Missing score for an open-ended question");
    manualScore += Math.min(score, q.points);
  }

  const totalScore = attempt.autoScore + manualScore;
  const gradePercent = computeGradePercent(totalScore, attempt.totalPoints);
  const status = decideFinalStatus(gradePercent, definition.passPercent, true, false);

  const updated = await db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      manualScore,
      totalScore,
      gradePercent,
      status,
      passed: status === "PASSED",
      reviewedByUserId: user.id,
      reviewedAt: new Date(),
    },
  });

  await createAuditLog({
    actorUserId: user.id,
    action: "quiz.review",
    targetType: "QuizAttempt",
    targetId: attempt.id,
    details: {
      courseId: attempt.lesson.module.courseId,
      lessonId: attempt.lessonId,
      manualScore,
      totalScore,
      gradePercent,
      status,
    },
  });

  await createNotification({
    userId: attempt.userId ?? "",
    type: "quiz_graded",
    title: "Quiz graded",
    body:
      status === "PASSED"
        ? `You passed the quiz "${attempt.lesson.title}".`
        : `Your quiz attempt on "${attempt.lesson.title}" did not reach the pass mark.`,
    link: "/dashboard",
  });

  if (status === "PASSED") {
    await markQuizLessonComplete(attempt.userId ?? "", attempt.lessonId, attempt.lesson.module.courseId);
  }

  return { status, manualScore, totalScore, gradePercent, passed: updated.passed };
}
