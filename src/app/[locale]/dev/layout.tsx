import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { requireDevSessionWithAnyPermission } from "@/lib/dev-access";

/**
 * Shared server-side boundary for every /dev page. Production builds render
 * 404, and in development only an authenticated admin or instructor with the
 * advertising verification permission can load the tooling.
 * The individual Server Actions repeat their own authorization checks.
 */
export default async function DevLayout({
  children,
}: {
  children: ReactNode;
}) {
  try {
    await requireDevSessionWithAnyPermission([
      "admin.users.manage",
      "advertising.purchase.create",
    ]);
  } catch {
    notFound();
  }

  return children;
}
