import { getSubmissions } from "@/actions/submission";
import { getRubric } from "@/actions/rubric";
import { CourseReviewsPanel } from "@/components/reviews/course-reviews-panel";

export const dynamic = "force-dynamic";

export default async function CourseReviewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [submissions, rubric] = await Promise.all([getSubmissions(id), getRubric(id)]);

  return (
    <CourseReviewsPanel
      courseId={id}
      initialSubmissions={submissions as unknown as SubmissionWithReviews[]}
      initialRubric={rubric}
    />
  );
}

interface SubmissionWithReviews {
  id: string;
  title: string;
  description: string;
  submissionUrl: string;
  submittedAt: Date;
  status: string;
  user: { id: string; name: string; username: string };
  reviews: { id: string; score: number; reviewer: { id: string; name: string; username: string } }[];
}