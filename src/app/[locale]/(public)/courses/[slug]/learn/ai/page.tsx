import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadLearnCourse } from "@/lib/learn-course";
import { AiAssistantPanel } from "@/components/learning/ai-assistant-panel";

interface AiSectionPageProps {
  params: Promise<{ slug: string }>;
}

export default async function AiSectionPage({ params }: AiSectionPageProps) {
  const { slug } = await params;
  const t = await getTranslations("course.hub");

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  if (data.course.aiAssistantEnabled === false) {
    redirect(`/courses/${slug}/learn`);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-text">{t("sectionAiTitle")}</h1>
          <p className="text-sm text-text-muted mt-1">{t("sectionAiSubtitle")}</p>
        </header>
        <AiAssistantPanel courseId={data.courseId} defaultOpen />
      </div>
    </div>
  );
}
