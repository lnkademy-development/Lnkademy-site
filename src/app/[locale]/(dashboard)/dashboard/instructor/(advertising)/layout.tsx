import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function InstructorAdvertisingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isFeatureEnabled("advertising_purchases"))) notFound();
  return <>{children}</>;
}