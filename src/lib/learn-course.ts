import { db } from "@/lib/db";
import { requireEnrollment } from "@/actions/enrollment";

export interface LearnCourseLesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  videoDurationSec: number | null;
  videoTranscript: string | null;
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

/**
 * Loads an enrolled student's course for the course-hub (learn) routes.
 * Throws when the course is not published, does not exist, or the user is
 * not enrolled — callers map that to notFound().
 */
export async function loadLearnCourse(slug: string): Promise<LearnCourseData> {
  const courseSummary = await db.course.findUnique({
    where: { slug },
    select: { id: true, status: true },
  });

  if (!courseSummary || courseSummary.status !== "PUBLISHED") {
    throw new Error("COURSE_NOT_AVAILABLE");
  }

  const { userId, isOwner } = await requireEnrollment(courseSummary.id);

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
              videoUrl: true,
              content: true,
              videoDurationSec: true,
              videoTranscript: true,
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
