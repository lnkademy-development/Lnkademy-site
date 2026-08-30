import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function HubAssistantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isFeatureEnabled("ai_hub_assistant"))) notFound();
  return <>{children}</>;
}