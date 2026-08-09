import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { Sidebar } from "@/components/layout/sidebar";
import { InstructorMobileNav } from "@/components/layout/instructor-mobile-nav";
import { HubAssistant } from "@/components/hub/hub-assistant";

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

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block">
        <Sidebar />
      </aside>
      <div className="flex-1 flex flex-col overflow-auto">
        <InstructorMobileNav />
        <main className="flex-1">{children}</main>
        <HubAssistant variant="floating" />
      </div>
    </div>
  );
}
