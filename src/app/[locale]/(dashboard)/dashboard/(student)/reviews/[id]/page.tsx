import { getReviewPageData } from "@/actions/review";
import { ReviewPageClient } from "@/components/reviews/review-page-client";

export const dynamic = "force-dynamic";

export default async function ReviewSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getReviewPageData(id);

  return <ReviewPageClient data={data} />;
}
