import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireEnrollment } from "@/actions/enrollment";
import { Player } from "@/components/learning/player";

interface LearnPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function LearnPage(props: LearnPageProps) {
  const { slug } = await props.params;
  const { lesson: lessonId } = await props.searchParams;

  const courseSummary = await db.course.findUnique({
    where: { slug },
    select: { id: true, status: true },
  });

  if (!courseSummary || courseSummary.status !== "PUBLISHED") {
    notFound();
  }

  let enrollmentResult;
  try {
    enrollmentResult = await requireEnrollment(courseSummary.id);
  } catch {
    notFound();
  }

  const { userId, isOwner } = enrollmentResult;

  const courseData = await db.course.findUnique({
    where: { id: courseSummary.id },
    select: {
      id: true, title: true, slug: true, instructorId: true, status: true, aiAssistantEnabled: true, communityEnabled: true,
      instructor: { select: { id: true, name: true, username: true } },
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true, title: true, sortOrder: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true, title: true,               type: true, videoUrl: true, content: true,
              videoDurationSec: true, isPreview: true, sortOrder: true,
              attachments: { select: { id: true, fileName: true, fileUrl: true, fileSize: true } },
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
    notFound();
  }

  const existingReview = await db.courseReview.findUnique({
    where: { courseId_userId: { courseId: courseData.id, userId } },
    select: { id: true },
  });

  const firstLesson = courseData.modules[0]?.lessons[0];
  const activeLessonId = lessonId ?? firstLesson?.id;

  if (!activeLessonId) {
    redirect(`/courses/${slug}`);
  }

  return (
    <Player
      course={{
        id: courseData.id,
        title: courseData.title,
        slug: courseData.slug,
        instructorId: courseData.instructorId,
        instructor: { name: courseData.instructor.name, username: courseData.instructor.username },
        aiAssistantEnabled: courseData.aiAssistantEnabled,
        communityEnabled: courseData.communityEnabled,
      }}
      modules={courseData.modules.map((m) => ({
        id: m.id,
        title: m.title,
        sortOrder: m.sortOrder,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          type: l.type as "VIDEO" | "TEXT" | "ATTACHMENT" | "ASSIGNMENT",
          content: l.content,
          videoUrl: l.videoUrl,
          videoDurationSec: l.videoDurationSec,
          isPreview: l.isPreview,
          sortOrder: l.sortOrder,
          attachments: l.attachments,
          completed: l.progress[0]?.completed ?? false,
          watchedDurationSec: l.progress[0]?.watchedDurationSec ?? 0,
        })),
      }))}
      activeLessonId={activeLessonId}
      isOwner={isOwner}
      userId={userId}
      hasReviewed={!!existingReview}
    />
  );
}
