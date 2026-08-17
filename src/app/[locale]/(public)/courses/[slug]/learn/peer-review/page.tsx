import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadLearnCourse } from "@/lib/learn-course";
import { getMyReviewHub } from "@/actions/review";
import { CoursePeerReview } from "@/components/learning/course-peer-review";

interface PeerReviewPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lesson?: string }>;
}

export default async function PeerReviewPage({ params, searchParams }: PeerReviewPageProps) {
  const { slug } = await params;
  const { lesson: lessonId } = await searchParams;

  let data;
  try {
    data = await loadLearnCourse(slug);
  } catch {
    notFound();
  }

  const courseId = data.courseId;

  const [{ pending, mySubmissions }, rubricCount] = await Promise.all([
    getMyReviewHub(lessonId),
    lessonId
      ? db.rubricCriterion.count({ where: { lessonId } })
      : db.rubricCriterion.count({ where: { courseId } }),
  ]);

  const scopedPending = pending
    .filter((p) => p.courseId === courseId)
    .map((p) => ({
      id: p.id,
      title: p.title,
      authorName: p.authorName,
      reviewCount: p.reviewCount,
      minReviews: p.minReviews,
      deadlineDays: p.deadlineDays,
      rubricCount: p.rubricCount,
      submissionStatus: p.submissionStatus,
    }));

  const scopedSubmissions = mySubmissions
    .filter((s) => s.courseId === courseId)
    .map((s) => ({
      id: s.id,
      title: s.title,
      status: s.status,
      reviewCount: s.reviewCount,
      minReviews: s.minReviews,
      averageScore: s.averageScore,
    }));

  const hasSubmission = scopedSubmissions.length > 0;

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6">
        <CoursePeerReview
          course={{ id: courseId, title: data.course.title }}
          pending={scopedPending}
          mySubmissions={scopedSubmissions}
          hasSubmission={hasSubmission}
          rubricCount={rubricCount}
          lessonId={lessonId}
        />
      </div>
    </div>
  );
}
