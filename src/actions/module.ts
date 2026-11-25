"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { notifyStudentsOfCourseUpdate } from "@/lib/services/course-notifications";
import { fetchBunnyTranscript } from "@/lib/services/bunny-stream";
import {
  createModuleSchema,
  updateModuleSchema,
  deleteModuleSchema,
  createLessonSchema,
  updateLessonSchema,
  deleteLessonSchema,
  addAttachmentSchema,
  removeAttachmentSchema,
  reorderModulesSchema,
  reorderLessonsSchema,
  type CreateModuleInput,
  type UpdateModuleInput,
  type CreateLessonInput,
  type UpdateLessonInput,
} from "@/lib/validations/instructor";

// ─── Session Helper ────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "course.edit")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

// ─── Ownership Check ───────────────────────────────────

async function assertCourseOwner(courseId: string, user: UserWithRoles): Promise<void> {  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  const isOwner = course.instructorId === user.id;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");
}

async function assertModuleOwner(moduleId: string, user: UserWithRoles): Promise<void> {
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    select: { courseId: true },
  });
  if (!mod) throw new Error("NOT_FOUND: Module not found");
  await assertCourseOwner(mod.courseId, user);
}

async function assertLessonOwner(lessonId: string, user: UserWithRoles): Promise<void> {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { module: { select: { courseId: true } } },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  await assertCourseOwner(lesson.module.courseId, user);
}

async function getCourseIdForModule(moduleId: string): Promise<string | null> {
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    select: { courseId: true },
  });
  return mod?.courseId ?? null;
}

async function getCourseIdForLesson(lessonId: string): Promise<string | null> {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { module: { select: { courseId: true } } },
  });
  return lesson?.module.courseId ?? null;
}

// ─── Module CRUD ───────────────────────────────────────

export async function createModule(input: CreateModuleInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = createModuleSchema.parse(input);

  await assertCourseOwner(parsed.courseId, user);

  const maxSort = await db.module.aggregate({
    where: { courseId: parsed.courseId },
    _max: { sortOrder: true },
  });

  const module = await db.module.create({
    data: {
      courseId: parsed.courseId,
      title: parsed.title,
      sortOrder: parsed.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Module",
    targetId: module.id,
    details: { courseId: parsed.courseId, title: parsed.title },
  });

  notifyStudentsOfCourseUpdate(parsed.courseId, `A new module "${module.title}" was added to the course.`).catch(console.error);

  return module;
}

export async function updateModule(input: UpdateModuleInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = updateModuleSchema.parse(input);

  await assertModuleOwner(parsed.id, user);

  const existingModule = await db.module.findUnique({
    where: { id: parsed.id },
    select: { courseId: true, title: true },
  });

  const module = await db.module.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Module",
    targetId: parsed.id,
    details: { changes: { title: parsed.title, sortOrder: parsed.sortOrder } },
  });

  if (existingModule && parsed.title !== undefined && parsed.title !== existingModule.title) {
    notifyStudentsOfCourseUpdate(
      existingModule.courseId,
      `The module "${existingModule.title}" was renamed to "${module.title}".`
    ).catch(console.error);
  }

  return module;
}

export async function deleteModule(input: { id: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = deleteModuleSchema.parse(input);

  await assertModuleOwner(parsed.id, user);

  const existingModule = await db.module.findUnique({
    where: { id: parsed.id },
    select: { courseId: true, title: true },
  });

  await db.module.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Module",
    targetId: parsed.id,
    details: { action: "deleted" },
  });

  if (existingModule) {
    notifyStudentsOfCourseUpdate(
      existingModule.courseId,
      `The module "${existingModule.title}" was removed from the course.`
    ).catch(console.error);
  }
}

export async function reorderModules(input: { courseId: string; moduleIds: string[] }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = reorderModulesSchema.parse(input);

  await assertCourseOwner(parsed.courseId, user);

  const updates = parsed.moduleIds.map((id, index) =>
    db.module.update({
      where: { id },
      data: { sortOrder: index },
    })
  );

  await db.$transaction(updates);

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Module",
    targetId: parsed.courseId,
    details: { action: "reordered", count: parsed.moduleIds.length },
  });
}

// ─── Lesson CRUD ───────────────────────────────────────

export async function createLesson(input: CreateLessonInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = createLessonSchema.parse(input);

  await assertModuleOwner(parsed.moduleId, user);

  const maxSort = await db.lesson.aggregate({
    where: { moduleId: parsed.moduleId },
    _max: { sortOrder: true },
  });

  const lesson = await db.lesson.create({
    data: {
      moduleId: parsed.moduleId,
      title: parsed.title,
      type: parsed.type,
      content: parsed.content,
      videoUrl: parsed.videoUrl,
      videoDurationSec: parsed.videoDurationSec,
      bunnyVideoId: parsed.bunnyVideoId ?? null,
      // A Bunny-hosted lesson starts encoding as soon as the upload succeeds.
      bunnyUploadStatus:
        parsed.bunnyUploadStatus ??
        (parsed.bunnyVideoId ? "processing" : null),
      sortOrder: parsed.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1,
      isPreview: parsed.isPreview,
      videoTranscript: parsed.videoTranscript,
      codeExercise: parsed.codeExercise as unknown as object | undefined,
      assignment: parsed.assignment as unknown as object | undefined,
      peerReview: parsed.peerReview as unknown as object | undefined,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Lesson",
    targetId: lesson.id,
    details: { moduleId: parsed.moduleId, title: parsed.title, type: parsed.type },
  });

  notifyStudentsOfCourseUpdate(
    await getCourseIdForModule(parsed.moduleId).then((id) => id ?? ""),
    `A new lecture "${lesson.title}" was added to the course.`
  ).catch(console.error);

  return lesson;
}

export async function updateLesson(input: UpdateLessonInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = updateLessonSchema.parse(input);

  await assertLessonOwner(parsed.id, user);

  const lesson = await db.lesson.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.type !== undefined && { type: parsed.type }),
      ...(parsed.content !== undefined && { content: parsed.content }),
      ...(parsed.videoUrl !== undefined && { videoUrl: parsed.videoUrl }),
      ...(parsed.videoDurationSec !== undefined && { videoDurationSec: parsed.videoDurationSec }),
      ...(parsed.bunnyVideoId !== undefined && { bunnyVideoId: parsed.bunnyVideoId }),
      ...(parsed.bunnyUploadStatus !== undefined && {
        bunnyUploadStatus: parsed.bunnyUploadStatus,
      }),
      // Newly attached Bunny video with no explicit status: it is encoding.
      ...(parsed.bunnyUploadStatus === undefined &&
        parsed.bunnyVideoId != null && { bunnyUploadStatus: "processing" }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
      ...(parsed.isPreview !== undefined && { isPreview: parsed.isPreview }),
      ...(parsed.videoTranscript !== undefined && { videoTranscript: parsed.videoTranscript }),
      ...(parsed.codeExercise !== undefined && {
        codeExercise: parsed.codeExercise as unknown as object,
      }),
      ...(parsed.assignment !== undefined && { assignment: parsed.assignment as unknown as object }),
      ...(parsed.peerReview !== undefined && {
        peerReview: parsed.peerReview as unknown as object,
      }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Lesson",
    targetId: parsed.id,
    details: { changes: { title: parsed.title, type: parsed.type } },
  });

  notifyStudentsOfCourseUpdate(
    (await getCourseIdForLesson(parsed.id)) ?? "",
    `The lecture "${lesson.title}" was updated by the instructor.`
  ).catch(console.error);

  return lesson;
}

/**
 * Persist a lesson's Bunny encoding status. Called by the authoring wizard once
 * `/api/bunny/status` reports the upload finished encoding.
 */
export async function updateBunnyStatus(lessonId: string, status: string) {
  const { user } = await requireInstructorSession();

  await assertLessonOwner(lessonId, user);

  return db.lesson.update({
    where: { id: lessonId },
    data: { bunnyUploadStatus: status },
    select: { id: true, bunnyUploadStatus: true },
  });
}

/**
 * Pull the captions for a finished Bunny upload into the lesson transcript.
 * Called by the authoring wizard when encoding completes.
 */
export async function fetchAndSaveBunnyTranscript(lessonId: string) {
  const { user } = await requireInstructorSession();

  await assertLessonOwner(lessonId, user);

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { bunnyVideoId: true },
  });
  if (!lesson?.bunnyVideoId) {
    throw new Error("CONFLICT: Lesson has no Bunny video");
  }

  const transcript = await fetchBunnyTranscript(lesson.bunnyVideoId);

  await db.lesson.update({
    where: { id: lessonId },
    data: {
      videoTranscript: transcript,
      bunnyUploadStatus: "finished",
    },
  });

  return { success: true };
}

export async function deleteLesson(input: { id: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = deleteLessonSchema.parse(input);

  await assertLessonOwner(parsed.id, user);

  const courseId = await getCourseIdForLesson(parsed.id);
  const existingLesson = await db.lesson.findUnique({
    where: { id: parsed.id },
    select: { title: true },
  });

  await db.lesson.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Lesson",
    targetId: parsed.id,
    details: { action: "deleted" },
  });

  if (existingLesson) {
    notifyStudentsOfCourseUpdate(
      courseId ?? "",
      `The lecture "${existingLesson.title}" was removed from the course.`
    ).catch(console.error);
  }
}

export async function reorderLessons(input: { moduleId: string; lessonIds: string[] }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = reorderLessonsSchema.parse(input);

  await assertModuleOwner(parsed.moduleId, user);

  const updates = parsed.lessonIds.map((id, index) =>
    db.lesson.update({
      where: { id },
      data: { sortOrder: index },
    })
  );

  await db.$transaction(updates);

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Lesson",
    targetId: parsed.moduleId,
    details: { action: "reordered", count: parsed.lessonIds.length },
  });
}

// ─── Attachment CRUD ───────────────────────────────────

export async function addAttachment(input: {
  lessonId: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  description?: string;
}) {
  const { userId, user } = await requireInstructorSession();
  const parsed = addAttachmentSchema.parse(input);

  await assertLessonOwner(parsed.lessonId, user);

  const attachment = await db.lessonAttachment.create({
    data: {
      lessonId: parsed.lessonId,
      fileName: parsed.fileName,
      fileUrl: parsed.fileUrl,
      fileSize: parsed.fileSize,
      description: parsed.description,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "LessonAttachment",
    targetId: attachment.id,
    details: { lessonId: parsed.lessonId, fileName: parsed.fileName },
  });

  notifyStudentsOfCourseUpdate(
    (await getCourseIdForLesson(parsed.lessonId)) ?? "",
    `New material "${parsed.fileName}" was added to the course resources.`
  ).catch(console.error);

  return attachment;
}

export async function removeAttachment(input: { id: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = removeAttachmentSchema.parse(input);

  const attachment = await db.lessonAttachment.findUnique({
    where: { id: parsed.id },
    select: { lessonId: true, fileName: true },
  });
  if (!attachment) throw new Error("NOT_FOUND: Attachment not found");

  await assertLessonOwner(attachment.lessonId, user);

  await db.lessonAttachment.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "LessonAttachment",
    targetId: parsed.id,
    details: { action: "deleted" },
  });

  notifyStudentsOfCourseUpdate(
    (await getCourseIdForLesson(attachment.lessonId)) ?? "",
    `The material "${attachment.fileName}" was removed from the course resources.`
  ).catch(console.error);
}

// ─── Read Actions ──────────────────────────────────────

export async function getModulesForCourse(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isInstructor = course.instructorId === session.user.id;
  const user = await getUserWithRoles(session.user.id);
  const isAdmin = user ? can(user, "admin.settings.edit") : false;
  if (!isInstructor && !isAdmin) throw new Error("FORBIDDEN: Not course owner");

  return db.module.findMany({
    where: { courseId },
    orderBy: { sortOrder: "asc" },
    include: {
      lessons: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          moduleId: true,
          title: true,
          type: true,
          content: true,
          videoUrl: true,
          bunnyVideoId: true,
          videoDurationSec: true,
          videoTranscript: true,
          codeExercise: true,
          assignment: true,
          peerReview: true,
          sortOrder: true,
          isPreview: true,
          quiz: true,
          attachments: {
            select: { id: true, fileName: true, fileUrl: true, fileSize: true, description: true },
          },
        },
      },
    },
  });
}

export async function getLessonForEdit(lessonId: string) {
  const { user } = await requireInstructorSession();

  await assertLessonOwner(lessonId, user);

  return db.lesson.findUnique({
    where: { id: lessonId },
    include: {
      attachments: true,
      module: { select: { id: true, title: true, courseId: true } },
    },
  });
}

// ─── Quiz Definition Save (authoring) ──────────────────

import { quizDefinitionSchema } from "@/lib/validations/quiz";

export async function saveQuizDefinition(input: { lessonId: string; quiz: unknown }) {
  const { userId, user } = await requireInstructorSession();
  if (!input.lessonId) throw new Error("VALIDATION: lessonId required");

  const definition = quizDefinitionSchema.parse(input.quiz);

  await assertLessonOwner(input.lessonId, user);

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { type: true, moduleId: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  if (lesson.type !== "QUIZ") {
    throw new Error("CONFLICT: Only quiz lessons can hold a quiz definition");
  }

  await db.lesson.update({
    where: { id: input.lessonId },
    data: { quiz: definition as unknown as object },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "quiz.definition.save",
    targetType: "Lesson",
    targetId: input.lessonId,
    details: {
      moduleId: lesson.moduleId,
      questions: definition.questions.length,
      passPercent: definition.passPercent,
      maxAttempts: definition.maxAttempts,
    },
  });

  notifyStudentsOfCourseUpdate(
    (await getCourseIdForLesson(input.lessonId)) ?? "",
    "A quiz in this course was updated by the instructor."
  ).catch(console.error);

  return { saved: true };
}

// ─── Peer Review Config Save (authoring) ───────────────

import { peerReviewConfigValidationSchema } from "@/lib/validations/instructor";

export async function savePeerReviewConfig(input: { lessonId: string; peerReview: unknown }) {
  const { userId, user } = await requireInstructorSession();
  if (!input.lessonId) throw new Error("VALIDATION: lessonId required");

  const config = peerReviewConfigValidationSchema.parse(input.peerReview);

  await assertLessonOwner(input.lessonId, user);

  const lesson = await db.lesson.findUnique({
    where: { id: input.lessonId },
    select: { type: true, moduleId: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  if (lesson.type !== "PEER_REVIEW") {
    throw new Error("CONFLICT: Only peer review lessons can hold a peer review config");
  }

  await db.lesson.update({
    where: { id: input.lessonId },
    data: { peerReview: config as unknown as object },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.edit",
    targetType: "Lesson",
    targetId: input.lessonId,
    details: {
      moduleId: lesson.moduleId,
      minReviews: config.minReviews,
      anonymous: config.anonymous,
      isRequiredForCompletion: config.isRequiredForCompletion,
    },
  });

  return { saved: true };
}
