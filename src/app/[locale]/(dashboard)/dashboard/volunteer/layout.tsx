import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { Sidebar } from "@/components/layout/sidebar";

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

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block">
        <Sidebar />
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
