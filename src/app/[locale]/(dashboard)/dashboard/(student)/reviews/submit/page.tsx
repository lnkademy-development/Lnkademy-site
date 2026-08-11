import { getMyReviewHub } from "@/actions/review";
import { SubmitProjectClient } from "@/components/reviews/submit-project-client";

export const dynamic = "force-dynamic";

export default async function SubmitProjectPage({
  searchParams,
}: {
  searchParams: Promise<{ course?: string }>;
}) {
  const { course } = await searchParams;
  const data = await getMyReviewHub();

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <SubmitProjectClient
        courses={data.courses}
        initialCourseId={course ?? null}
      />
    </div>
  );
}
