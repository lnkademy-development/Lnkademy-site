import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function VolunteerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserWithRoles(session.user.id);
  if (!user) redirect("/sign-in");

  const isVolunteer =
    hasRole(user, "VOLUNTEER") ||
    hasRole(user, "COMMITTEE_HEAD") ||
    hasRole(user, "COMMITTEE_VICE_HEAD") ||
    hasRole(user, "HEAD_OF_VOLUNTEERS");

  if (!isVolunteer) redirect("/dashboard");

  return <DashboardShell>{children}</DashboardShell>;
}
