import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { loadLearnCourse } from "@/lib/learn-course";
import { Player } from "@/components/learning/player";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

interface LearnPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function LearnPage(props: LearnPageProps) {
  const { slug } = await props.params;
  const { lesson: lessonId } = await props.searchParams;

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const { courseId, userId, isOwner, enrollmentStatus, course, modules } = data;

  const existingReview = await db.courseReview.findUnique({
    where: { courseId_userId: { courseId, userId } },
    select: { id: true },
  });

  const firstLesson = modules[0]?.lessons[0];
  const activeLessonId = lessonId ?? firstLesson?.id;

  if (!activeLessonId) {
    redirect(`/courses/${slug}`);
  }

  const completed =
    enrollmentStatus === "COMPLETED";
  const tCourse = completed ? await getTranslations("course") : null;

  return (
    <div>
      {completed && tCourse && (
        <div className="bg-success/10 border-b border-success/20 px-4 py-2 flex items-center justify-center gap-2 text-sm text-success">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {tCourse("completedBanner")}
        </div>
      )}
      <Player
      course={{
        id: course.id,
        title: course.title,
        slug: course.slug,
        instructorId: course.instructorId,
        instructor: { name: course.instructor.name, username: course.instructor.username },
        aiAssistantEnabled: course.aiAssistantEnabled,
        communityEnabled: course.communityEnabled,
      }}
      modules={modules.map((m) => ({
        id: m.id,
        title: m.title,
        sortOrder: m.sortOrder,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          type: l.type as "VIDEO" | "TEXT" | "ATTACHMENT" | "ASSIGNMENT" | "QUIZ" | "CODE_EXERCISE" | "PEER_REVIEW",
          content: l.content,
          videoUrl: l.videoUrl,
          bunnyEmbedUrl: l.bunnyEmbedUrl,
          videoDurationSec: l.videoDurationSec,
          videoTranscript: l.videoTranscript,
          codeExercise: l.codeExercise,
          assignment: l.assignment,
          isPreview: l.isPreview,
          sortOrder: l.sortOrder,
          quiz: l.quiz,
          peerReview: l.peerReview,
          quizAttempt: l.quizAttempt,
          attachments: l.attachments,
          completed: l.completed,
          watchedDurationSec: l.watchedDurationSec,
        })),
      }))}
      activeLessonId={activeLessonId}
      isOwner={isOwner}
      userId={userId}
      hasReviewed={!!existingReview}
      embedded
    />
    </div>
  );
}
