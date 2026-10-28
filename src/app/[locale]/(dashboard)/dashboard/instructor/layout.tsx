import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { InstructorChatWidget } from "@/components/ai-chat/instructor-chat-widget";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { isInstructorAiAllowed } from "@/lib/services/ai";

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
  // Instructor AI chat bubble: gated on the legacy visibility flags
  // (ai_enabled + ai_instructor_toggle via isInstructorAiAllowed). The hub
  // assistant and the instructor AI now share one floating widget with tabs.
  const showInstructorAi = await isInstructorAiAllowed();

  return (
    <DashboardShell>
      {(assistantEnabled || showInstructorAi) && (
        <InstructorChatWidget
          assistantEnabled={assistantEnabled}
          showAi={showInstructorAi}
        />
      )}
      {children}
    </DashboardShell>
  );
}
