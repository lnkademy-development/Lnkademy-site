import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loadLearnCourse, progressSummary } from "@/lib/learn-course";
import { CourseHubShell } from "@/components/learning/course-hub-shell";
import { AiChatWidget } from "@/components/ai-chat/ai-chat-widget";
import { isAiShownOnCourses } from "@/lib/services/ai";

interface LearnLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

/**
 * The learning area is behind enrollment, so it is not a search result: the
 * layout marks every page under it noindex in one place.
 */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Learning",
    robots: { index: false, follow: false },
  };
}

export default async function LearnLayout({ children, params }: LearnLayoutProps) {
  const { slug } = await params;

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const progress = progressSummary(data.modules);

  if (progress.total === 0) {
    redirect(`/courses/${slug}`);
  }

  // Student chat bubble: only on enrolled course-viewing pages, and only when
  // the legacy AI visibility flags say AI is currently shown to students
  // (ai_enabled + ai_student_visible, per the two-parallel-settings finding).
  // requireEnrollment() (inside loadLearnCourse) already guarantees the caller
  // is enrolled; the ACTIVE check keeps the bubble off COMPLETED-only pages.
  const showStudentAi =
    data.enrollmentStatus === "ACTIVE" && (await isAiShownOnCourses());

  return (
    <CourseHubShell
      course={{
        slug: data.course.slug,
        title: data.course.title,
        aiAssistantEnabled: data.course.aiAssistantEnabled,
        communityEnabled: data.course.communityEnabled,
      }}
      modules={data.modules.map((m) => ({
        id: m.id,
        title: m.title,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          completed: l.completed,
        })),
      }))}
      progress={progress}
    >
      {showStudentAi && (
        <AiChatWidget
          variant="student"
          courseId={data.courseId}
          courseTitle={data.course.title}
          position="end"
        />
      )}
      {children}
    </CourseHubShell>
  );
}
