import { redirect } from "next/navigation";

interface VerifyPageProps {
  params: Promise<{ code: string }>;
}

export default async function VerifyVolunteerCertificatePage(props: VerifyPageProps) {
  const { code } = await props.params;
  redirect(`/verify/${code}`);
}
