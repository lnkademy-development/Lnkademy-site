import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, can } from "@/lib/authorization";
import { Sidebar } from "@/components/layout/sidebar";
import { AdminRouteGuard } from "@/components/dashboard/admin-route-guard";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserWithRoles(session.user.id);
  if (!user) redirect("/sign-in");

  if (!can(user, "admin.users.manage")) {
    redirect("/dashboard");
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block">
        <Sidebar />
      </aside>
      <main className="flex-1 overflow-auto">
        <AdminRouteGuard>{children}</AdminRouteGuard>
      </main>
    </div>
  );
}
