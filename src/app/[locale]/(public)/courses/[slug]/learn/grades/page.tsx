import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadLearnCourse, progressSummary } from "@/lib/learn-course";
import { getMyReviewHub } from "@/actions/review";
import { GradesProgress } from "@/components/learning/grades-progress";

interface GradesPageProps {
  params: Promise<{ slug: string }>;
}

export default async function GradesPage({ params }: GradesPageProps) {
  const { slug } = await params;

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const progress = progressSummary(data.modules);

  const [{ mySubmissions }, certificate] = await Promise.all([
    getMyReviewHub(),
    db.certificate.findUnique({
      where: { userId_courseId: { userId: data.userId, courseId: data.courseId } },
      select: { issuedAt: true },
    }),
  ]);

  const scopedSubmissions = mySubmissions
    .filter((s) => s.courseId === data.courseId)
    .map((s) => ({
      id: s.id,
      title: s.title,
      status: s.status,
      reviewCount: s.reviewCount,
      minReviews: s.minReviews,
      averageScore: s.averageScore,
    }));

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6">
        <GradesProgress
          certificateAvailable={data.course.certificateAvailable}
          modules={data.modules.map((m) => ({
            id: m.id,
            title: m.title,
            lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, completed: l.completed })),
          }))}
          progress={progress}
          submissions={scopedSubmissions}
          certificate={certificate}
        />
      </div>
    </div>
  );
}
