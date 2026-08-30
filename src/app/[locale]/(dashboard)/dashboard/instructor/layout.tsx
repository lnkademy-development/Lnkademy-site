import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { HubAssistant } from "@/components/hub/hub-assistant";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export default async function InstructorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserWithRoles(session.user.id);
  if (!user) redirect("/sign-in");

  if (!hasRole(user, "INSTRUCTOR")) {
    redirect("/dashboard");
  }

  const assistantEnabled = await isFeatureEnabled("ai_hub_assistant");

  return (
    <DashboardShell>
      {assistantEnabled && <HubAssistant variant="floating" />}
      {children}
    </DashboardShell>
  );
}
