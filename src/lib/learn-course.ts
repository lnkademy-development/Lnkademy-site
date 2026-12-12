import { db } from "@/lib/db";
import { requireEnrollment } from "@/actions/enrollment";
import { signBunnyEmbedUrl } from "@/lib/services/bunny-stream";
import { sanitize } from "@/lib/sanitize";

/**
 * Resolve a token-signed Bunny playback URL for a lesson.
 *
 * Only called from `loadLearnCourse`, i.e. after `requireEnrollment` has already
 * authorized the viewer (enrolled student, owner, or admin), so signed URLs
 * never reach an unenrolled client. Uses Bunny Stream embed view token
 * authentication; degrades to null when the lesson is not Bunny-hosted or the
 * Bunny env is not configured (never throws into the loader).
 */
function lessonBunnyEmbedUrl(bunnyVideoId: string | null): string | null {
  if (!bunnyVideoId) return null;
  try {
    return signBunnyEmbedUrl(bunnyVideoId);
  } catch {
    return null;
  }
}

export interface LearnCourseLesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  videoDurationSec: number | null;
  videoTranscript: string | null;
  bunnyVideoId: string | null;
  bunnyUploadStatus: string | null;
  /**
   * Token-signed Bunny playback URL, built server-side in this enrollment-gated
   * loader. Null when the lesson is not Bunny-hosted or Bunny env is
   * unconfigured. Carries a short-lived `token`/`expires` pair (see
   * `signBunnyPlaybackUrl`), so it is only ever produced for an authorized
   * (enrolled or owner) viewer.
   */
  bunnyEmbedUrl: string | null;
  codeExercise: unknown | null;
  assignment: unknown | null;
  isPreview: boolean;
  sortOrder: number;
  quiz: unknown | null;
  peerReview: {
    minReviews: number;
    anonymous: boolean;
    deadlineDays: number | null;
    minFeedbackLength: number;
    eligibility: string;
    isRequiredForCompletion: boolean;
    linkedAssignmentLessonId: string | null;
  } | null;
  quizAttempt:
    | {
        id: string;
        attemptNumber: number;
        status: string;
        autoScore: number;
        manualScore: number;
        totalScore: number;
        totalPoints: number;
        gradePercent: number;
        passed: boolean;
        reviewedAt: Date | null;
      }
    | null
    | undefined;
  attachments: { id: string; fileName: string; fileUrl: string; fileSize: number | null; description: string | null }[];
  completed: boolean;
  watchedDurationSec: number;
}

export interface LearnCourseModule {
  id: string;
  title: string;
  sortOrder: number;
  lessons: LearnCourseLesson[];
}

export interface LearnCourseData {
  courseId: string;
  userId: string;
  isOwner: boolean;
  enrollmentStatus: "ACTIVE" | "COMPLETED" | null;
  course: {
    id: string;
    title: string;
    slug: string;
    instructorId: string;
    instructor: { name: string; username: string };
    aiAssistantEnabled: boolean;
    communityEnabled: boolean;
    description: string;
    learningOutcomes: string[];
    prerequisites: string;
    targetAudience: string;
    level: string;
    language: string;
    estimatedHours: number | null;
    averageRating: number;
    enrolledCount: number;
    tags: string[];
    certificateAvailable: boolean;
  };
  modules: LearnCourseModule[];
}

export interface ProgressSummary {
  completed: number;
  total: number;
}

export function progressSummary(modules: LearnCourseModule[]): ProgressSummary {
  const lessons = modules.flatMap((m) => m.lessons);
  return {
    completed: lessons.filter((l) => l.completed).length,
    total: lessons.length,
  };
}

// ─── Free Preview ──────────────────────────────────────

export interface CoursePreviewInfo {
  courseId: string;
  title: string;
  slug: string;
  instructorName: string;
  thumbnailUrl: string | null;
  previewLessons: {
    id: string;
    title: string;
    type: string;
    videoDurationSec: number | null;
  }[];
}

/** Public info about which lessons of a published course are free previews. */
export async function getCoursePreviewInfo(slug: string): Promise<CoursePreviewInfo | null> {
  const course = await db.course.findUnique({
    where: { slug },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      deletedAt: true,
      thumbnailUrl: true,
      instructor: { select: { name: true } },
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          lessons: {
            where: { isPreview: true },
            orderBy: { sortOrder: "asc" },
            select: { id: true, title: true, type: true, videoDurationSec: true },
          },
        },
      },
    },
  });
  if (!course || course.deletedAt || course.status !== "PUBLISHED") return null;

  return {
    courseId: course.id,
    title: course.title,
    slug: course.slug,
    instructorName: course.instructor.name,
    thumbnailUrl: course.thumbnailUrl,
    previewLessons: course.modules.flatMap((m) => m.lessons),
  };
}

export interface PreviewLessonData {
  courseTitle: string;
  courseSlug: string;
  lesson: {
    id: string;
    title: string;
    type: string;
    videoUrl: string | null;
    videoDurationSec: number | null;
    content: string | null;
    attachments: { id: string; fileName: string; fileUrl: string; fileSize: number | null; description: string | null }[];
  };
}

/**
 * Loads one FREE-PREVIEW lesson of a published course for a signed-in user
 * who is NOT enrolled. Server-side authorization:
 * - course must be PUBLISHED and not deleted,
 * - the requested lesson must be flagged isPreview,
 * - caller must ensure an authenticated session (page-level redirect).
 * Non-preview lessons are never selectable here, so protected content and
 * its URLs never leave the server for unenrolled users.
 */
export async function loadPreviewLesson(
  slug: string,
  lessonId: string
): Promise<PreviewLessonData> {
  const course = await db.course.findUnique({
    where: { slug },
    select: { id: true, title: true, slug: true, status: true, deletedAt: true },
  });
  if (!course || course.deletedAt || course.status !== "PUBLISHED") {
    throw new Error("COURSE_NOT_AVAILABLE");
  }

  const lesson = await db.lesson.findFirst({
    where: { id: lessonId, isPreview: true, module: { courseId: course.id } },
    select: {
      id: true,
      title: true,
      type: true,
      videoUrl: true,
      videoDurationSec: true,
      content: true,
      attachments: {
        select: { id: true, fileName: true, fileUrl: true, fileSize: true, description: true },
      },
    },
  });
  if (!lesson) throw new Error("LESSON_NOT_PREVIEW");

  return {
    courseTitle: course.title,
    courseSlug: course.slug,
    lesson: {
      ...lesson,
      content: lesson.content ? sanitize(lesson.content) : lesson.content,
    },
  };
}

/**
 * Loads an enrolled student's course for the course-hub (learn) routes.
 * Throws when the course does not exist or the user is not enrolled —
 * callers map that to notFound().
 *
 * Access rules:
 * - PUBLISHED courses: open to enrolled users (ACTIVE or COMPLETED —
 *   completion is a progress state, not an access state).
 * - ARCHIVED (unpublished) courses: still open to enrolled users; only
 *   public discovery is removed.
 * - DRAFT / PENDING_REVIEW / deleted: blocked except owner/admin via
 *   requireEnrollment's ownership bypass.
 */
export async function loadLearnCourse(slug: string): Promise<LearnCourseData> {
  const courseSummary = await db.course.findUnique({
    where: { slug },
    select: { id: true, status: true, deletedAt: true },
  });

  if (
    !courseSummary ||
    courseSummary.deletedAt ||
    (courseSummary.status !== "PUBLISHED" && courseSummary.status !== "ARCHIVED")
  ) {
    throw new Error("COURSE_NOT_AVAILABLE");
  }

  const { userId, isOwner } = await requireEnrollment(courseSummary.id);

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: courseSummary.id } },
    select: { status: true },
  });

  const courseData = await db.course.findUnique({
    where: { id: courseSummary.id },
    select: {
      id: true,
      title: true,
      slug: true,
      instructorId: true,
      status: true,
      aiAssistantEnabled: true,
      communityEnabled: true,
      description: true,
      learningOutcomes: true,
      prerequisites: true,
      targetAudience: true,
      level: true,
      language: true,
      estimatedHours: true,
      averageRating: true,
      enrolledCount: true,
      tags: true,
      certificateAvailable: true,
      instructor: { select: { id: true, name: true, username: true } },
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          sortOrder: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              type: true,
              content: true,
              videoUrl: true,
              videoDurationSec: true,
              videoTranscript: true,
              bunnyVideoId: true,
              bunnyUploadStatus: true,
              codeExercise: true,
              assignment: true,
              isPreview: true,
              sortOrder: true,
              quiz: true,
              peerReview: true,
              quizAttempts: {
                where: { userId },
                orderBy: { attemptNumber: "desc" },
                take: 1,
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
              },
              attachments: { select: { id: true, fileName: true, fileUrl: true, fileSize: true, description: true } },
              progress: {
                where: { userId },
                take: 1,
                select: { completed: true, watchedDurationSec: true },
              },
            },
          },
        },
      },
    },
  });

  if (!courseData) {
    throw new Error("COURSE_NOT_FOUND");
  }

  return {
    courseId: courseData.id,
    userId,
    isOwner,
    enrollmentStatus: (enrollment?.status as "ACTIVE" | "COMPLETED" | null) ?? null,
    course: {
      id: courseData.id,
      title: courseData.title,
      slug: courseData.slug,
      instructorId: courseData.instructorId,
      instructor: courseData.instructor,
      aiAssistantEnabled: courseData.aiAssistantEnabled,
      communityEnabled: courseData.communityEnabled,
      description: courseData.description,
      learningOutcomes: courseData.learningOutcomes,
      prerequisites: courseData.prerequisites,
      targetAudience: courseData.targetAudience,
      level: courseData.level,
      language: courseData.language,
      estimatedHours: courseData.estimatedHours,
      averageRating: courseData.averageRating,
      enrolledCount: courseData.enrolledCount,
      tags: courseData.tags,
      certificateAvailable: courseData.certificateAvailable,
    },
    modules: courseData.modules.map((m) => ({
      id: m.id,
      title: m.title,
      sortOrder: m.sortOrder,
      lessons: m.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        type: l.type,
        content: l.content,
        videoUrl: l.videoUrl,
        videoDurationSec: l.videoDurationSec,
        videoTranscript: l.videoTranscript,
        bunnyVideoId: l.bunnyVideoId,
        bunnyUploadStatus: l.bunnyUploadStatus,
        bunnyEmbedUrl: lessonBunnyEmbedUrl(l.bunnyVideoId),
        codeExercise: l.codeExercise,
        assignment: l.assignment,
        isPreview: l.isPreview,
        sortOrder: l.sortOrder,
        quiz: l.quiz,
        quizAttempt: l.quizAttempts[0],
        attachments: l.attachments,
        peerReview: l.peerReview as LearnCourseLesson["peerReview"],
        completed: l.progress[0]?.completed ?? false,
        watchedDurationSec: l.progress[0]?.watchedDurationSec ?? 0,
      })),
    })),
  };
}
