import { notFound } from "next/navigation";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function HubNearbyPlacesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isFeatureEnabled("recording_places"))) notFound();
  return <>{children}</>;
}