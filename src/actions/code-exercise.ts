"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { runCodeExerciseSchema, type RunCodeExerciseInput } from "@/lib/validations/code-execution";
import { codeExerciseSchema, type CodeExercise } from "@/lib/validations/instructor";
import {
  codeExecutionService,
  type CodeExecutionResult,
} from "@/lib/services/code-execution";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

const rateLimitKey = "codeExecution";

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user;
}

function toConfig(raw: unknown): CodeExercise {
  const parsed = codeExerciseSchema.safeParse(raw);
  if (!parsed.success) throw new Error("CONFLICT: Code exercise is not configured");
  return parsed.data;
}

/**
 * Runs student code for a CODE_EXERCISE lesson inside the sandboxed execution
 * service. The student is never allowed to choose the language — it is fixed
 * by the lesson's authored config — and the code is executed with hard
 * CPU/memory/time limits and zero network access. No lnkademy credentials,
 * env vars, or host filesystem access are exposed to the sandbox.
 */
export async function runCodeExercise(
  input: RunCodeExerciseInput
): Promise<CodeExecutionResult> {
  if (!(await isFeatureEnabled("code_execution"))) {
    throw new Error("CONFLICT: Code execution is currently disabled.");
  }

  const user = await requireSession();
  const parsed = runCodeExerciseSchema.parse(input);

  const lesson = await db.lesson.findUnique({
    where: { id: parsed.lessonId },
    select: {
      id: true,
      type: true,
      codeExercise: true,
      module: { select: { courseId: true } },
    },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  if (lesson.type !== "CODE_EXERCISE") throw new Error("CONFLICT: Lesson is not a code exercise");

  const course = await db.course.findUnique({
    where: { id: lesson.module.courseId },
    select: { id: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const { allowed } = await checkRateLimit(`${rateLimitKey}:${user.id}`, RATE_LIMITS.CODE_EXECUTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many code runs. Please wait a moment.");

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: course.id } },
    select: { id: true, status: true },
  });
  if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
    throw new Error("FORBIDDEN: You must be enrolled in this course");
  }

  const config = toConfig(lesson.codeExercise);
  return codeExecutionService.run(config.language, parsed.code);
}
