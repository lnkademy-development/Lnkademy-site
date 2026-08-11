import { notFound, redirect } from "next/navigation";
import { loadLearnCourse, progressSummary } from "@/lib/learn-course";
import { CourseHubShell } from "@/components/learning/course-hub-shell";

interface LearnLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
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
      {children}
    </CourseHubShell>
  );
}
