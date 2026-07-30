"use client";

import { useRouter, usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  ChevronDown,
  LayoutDashboard,
  GraduationCap,
  ClipboardList,
  Users,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserRoles } from "@/lib/hooks";
import { WORKSPACES as WS_DEFS } from "@/lib/routes";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  GraduationCap,
  ClipboardList,
  Users,
  Shield,
};

export function WorkspaceSwitcher() {
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const userRoles = useUserRoles();

  const availableWorkspaces = WS_DEFS.filter((ws) => {
    return userRoles.some((ra) => ws.roles.includes(ra.role));
  });

  const currentWorkspace = availableWorkspaces.find((ws) =>
    pathname.startsWith(ws.href)
  ) ?? availableWorkspaces[0];

  const CurrentIcon = currentWorkspace ? ICON_MAP[currentWorkspace.icon] : undefined;

  if (availableWorkspaces.length <= 1) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
          "bg-surface-muted hover:bg-border text-text"
        )}
      >
        {CurrentIcon && <CurrentIcon className="w-4 h-4" />}
        <span>{currentWorkspace ? t(currentWorkspace.labelKey) : t("dashboard")}</span>
        <ChevronDown className="w-4 h-4 text-text-muted" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 mt-2 w-48 bg-surface rounded-lg shadow-lg border border-border z-50 py-1">
            {availableWorkspaces.map((ws) => {
              const Icon = ICON_MAP[ws.icon];
              return (
                <button
                  key={ws.href}
                  onClick={() => {
                    router.push(ws.href);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex items-center gap-2 w-full px-4 py-2 text-sm transition-colors",
                    currentWorkspace?.href === ws.href
                      ? "bg-primary text-white"
                      : "text-text hover:bg-surface-muted"
                  )}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  {t(ws.labelKey)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
