import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function InstructorReferralLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isFeatureEnabled("instructor_referral"))) notFound();
  return <>{children}</>;
}