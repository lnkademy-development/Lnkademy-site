"use client";

import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import { usePermission } from "@/lib/hooks";
import { ADMIN_PAGES } from "@/lib/permissions";
import { Forbidden } from "@/components/dashboard/forbidden";

export function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { ready, isSuperAdmin, canAdminPage } = usePermission();

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isSuperAdmin) return <>{children}</>;

  const dashIdx = pathname.indexOf("/dashboard");
  const rest = dashIdx >= 0 ? pathname.slice(dashIdx) : pathname;

  const match = [...ADMIN_PAGES]
    .sort((a, b) => b.href.length - a.href.length)
    .find((p) => rest === p.href || rest.startsWith(p.href + "/"));

  if (!match || !canAdminPage(match.href)) return <Forbidden />;

  return <>{children}</>;
}
