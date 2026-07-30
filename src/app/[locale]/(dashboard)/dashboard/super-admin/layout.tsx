import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getUserWithRoles, can } from "@/lib/authorization";
import { SuperAdminSidebar } from "@/components/layout/super-admin-sidebar";
import { getTranslations } from "next-intl/server";

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const t = await getTranslations("dashboard.superAdmin");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/sign-in");

  const user = await getUserWithRoles(session.user.id);
  if (!user) redirect("/sign-in");

  if (!can(user, "admin.audit.view")) {
    redirect("/dashboard/admin");
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      <aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block">
        <div className="p-4 border-b border-border">
          <h2 className="text-sm font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
            {t("title")}
          </h2>
        </div>
        <SuperAdminSidebar />
      </aside>
      <main className="flex-1 overflow-auto p-6">{children}</main>
    </div>
  );
}
