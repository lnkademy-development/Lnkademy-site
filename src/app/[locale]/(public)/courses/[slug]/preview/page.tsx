import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { loadPreviewLesson, getCoursePreviewInfo } from "@/lib/learn-course";
import { PreviewPlayer } from "@/components/learning/preview-player";

export const dynamic = "force-dynamic";

interface PreviewPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function CoursePreviewPage(props: PreviewPageProps) {
  const { slug } = await props.params;
  const { lesson: lessonId } = await props.searchParams;

  // Free preview is available to registered users only.
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(`/courses/${slug}/preview?lesson=${lessonId ?? ""}`)}`);
  }

  // If no lesson selected, pick the first preview lesson then re-run the gate.
  if (!lessonId) {
    const info = await getCoursePreviewInfo(slug);
    if (!info || info.previewLessons.length === 0) notFound();
    redirect(`/courses/${slug}/preview?lesson=${info.previewLessons[0].id}`);
  }

  let data;
  try {
    data = await loadPreviewLesson(slug, lessonId);
  } catch {
    notFound();
  }

  return (
    <PreviewPlayer
      courseTitle={data.courseTitle}
      courseSlug={data.courseSlug}
      lesson={data.lesson}
    />
  );
}
