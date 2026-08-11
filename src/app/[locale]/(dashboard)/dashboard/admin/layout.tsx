import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, can } from "@/lib/authorization";
import { DashboardShell } from "@/components/layout/dashboard-shell";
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
    <DashboardShell>
      <AdminRouteGuard>{children}</AdminRouteGuard>
    </DashboardShell>
  );
}
