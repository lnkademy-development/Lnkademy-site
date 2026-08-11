import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { loadLearnCourse } from "@/lib/learn-course";
import { DiscussionThread } from "@/components/community/discussion-thread";

interface DiscussionPageProps {
  params: Promise<{ slug: string }>;
}

export default async function DiscussionPage({ params }: DiscussionPageProps) {
  const { slug } = await params;
  const t = await getTranslations("course.hub");

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  if (data.course.communityEnabled === false) {
    redirect(`/courses/${slug}/learn`);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-text">{t("sectionDiscussionTitle")}</h1>
          <p className="text-sm text-text-muted mt-1">{t("sectionDiscussionSubtitle")}</p>
        </header>
        <DiscussionThread
          courseId={data.courseId}
          courseSlug={data.course.slug}
          currentUserId={data.userId}
          instructorId={data.course.instructorId}
        />
      </div>
    </div>
  );
}
