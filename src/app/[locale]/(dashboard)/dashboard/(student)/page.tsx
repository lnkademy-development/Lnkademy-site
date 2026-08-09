import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";

export default async function DashboardPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  // Every account is a Student first: /dashboard is the universal student
  // workspace and is reachable by any authenticated user (instructors,
  // admins, volunteers, etc.). Login landings for higher-privilege roles are
  // decided by getDashboardRoute at the sign-in flow, not here.
  return <StudentDashboard />;
}
