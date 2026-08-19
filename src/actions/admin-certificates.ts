"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { regenerateAllCertificatePdfs } from "@/actions/certificate";
import { regenerateAllDiplomaCertificatePdfs } from "@/actions/diploma-certificates";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.users.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

export async function adminRegenerateAllPdfs() {
  await requireAdminSession();
  const [courseResult, diplomaResult] = await Promise.all([
    regenerateAllCertificatePdfs(),
    regenerateAllDiplomaCertificatePdfs(),
  ]);
  return {
    courseCertificates: courseResult,
    diplomaCertificates: diplomaResult,
  };
}
