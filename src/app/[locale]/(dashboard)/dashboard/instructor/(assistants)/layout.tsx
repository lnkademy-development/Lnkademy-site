import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function InstructorAssistantsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isFeatureEnabled("instructor_assistants"))) notFound();
  return <>{children}</>;
}