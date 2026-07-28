import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";

const ROLE_PRIORITY: Record<string, string> = {
  ADMIN: "/dashboard/admin",
  SUPER_ADMIN: "/dashboard/admin",
  INSTRUCTOR: "/dashboard/instructor",
  VOLUNTEER: "/dashboard/volunteer",
  COMMITTEE_HEAD: "/dashboard/volunteer",
  COMMITTEE_VICE_HEAD: "/dashboard/volunteer",
};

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

  for (const role of roles) {
    const target = ROLE_PRIORITY[role];
    if (target) {
      redirect(target);
    }
  }

  return <StudentDashboard />;
}
