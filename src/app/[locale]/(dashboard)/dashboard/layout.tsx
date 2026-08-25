import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getBooleanSetting } from "@/lib/services/settings";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) redirect("/sign-in");

  const requireVerification = await getBooleanSetting("signup_verification_enabled", true);
  if (requireVerification && !session.user.emailVerified) {
    const emailParam = encodeURIComponent(session.user.email);
    redirect(`/check-email?email=${emailParam}`);
  }

  return <>{children}</>;
}
