import { getMyReviewHub } from "@/actions/review";
import { ReviewHubClient } from "@/components/reviews/review-hub-client";

export const dynamic = "force-dynamic";

export default async function PeerReviewsHubPage() {
  const data = await getMyReviewHub();

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <ReviewHubClient
        pending={data.pending}
        mySubmissions={data.mySubmissions}
        courses={data.courses}
      />
    </div>
  );
}
