import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { requireDevSessionWithAnyPermission } from "@/lib/dev-access";

// Dev verification pages may query the database or session state at render
// time. Force dynamic rendering so Next.js never executes them during static
// prerender/build; runtime access is still guarded below.
export const dynamic = "force-dynamic";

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
