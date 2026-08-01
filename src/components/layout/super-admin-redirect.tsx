import { redirect } from "next/navigation";

export default async function SuperAdminRedirect({
  params,
  to,
}: {
  params: Promise<{ locale: string }>;
  to: string;
}): Promise<never> {
  const { locale } = await params;
  redirect(`/${locale}${to}`);
}
