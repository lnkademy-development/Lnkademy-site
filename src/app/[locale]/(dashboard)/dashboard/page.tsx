import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getDashboardRoute } from "@/lib/routes";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";

export default async function DashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const roleAssignments = await db.roleAssignment.findMany({
    where: {
      userId: session.user.id,
      revokedAt: null,
    },
    select: {
      role: true,
    },
  });

  const roles = roleAssignments.map((r) => r.role);
  const target = getDashboardRoute(roles);

  if (target && target !== "/dashboard") {
    redirect(target);
  }

  return <StudentDashboard />;
}
