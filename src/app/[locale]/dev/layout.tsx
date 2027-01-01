import type { ReactNode } from "react";
import { requireDevAdmin } from "@/lib/dev-only";

/**
 * Every /dev page is a manual verification harness, never a product page.
 * This layout is the single gate in front of all of them: 404 in production,
 * and 404 unless an admin is signed in during development.
 */
export const dynamic = "force-dynamic";

export default async function DevLayout({ children }: { children: ReactNode }) {
  await requireDevAdmin();
  return <>{children}</>;
}
