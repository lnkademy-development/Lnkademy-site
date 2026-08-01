import SuperAdminRedirect from "@/components/layout/super-admin-redirect";

export default function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <SuperAdminRedirect params={params} to="/dashboard/admin/volunteer-oversight" />;
}
