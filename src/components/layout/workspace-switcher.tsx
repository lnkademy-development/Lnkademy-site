"use client";

import { useRouter, usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, LayoutDashboard, GraduationCap, ClipboardList, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserRoles } from "@/lib/hooks";

interface Workspace {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

const WORKSPACES: Workspace[] = [
  { label: "Student", href: "/dashboard", icon: LayoutDashboard, roles: ["STUDENT"] },
  { label: "Instructor", href: "/dashboard/instructor", icon: GraduationCap, roles: ["INSTRUCTOR"] },
  { label: "Volunteer", href: "/dashboard/volunteer", icon: ClipboardList, roles: ["VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD"] },
  { label: "Admin", href: "/dashboard/admin", icon: Shield, roles: ["ADMIN", "SUPER_ADMIN"] },
];

export function WorkspaceSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const userRoles = useUserRoles();

  const availableWorkspaces = WORKSPACES.filter((ws) => {
    return userRoles.some((ra) => ws.roles.includes(ra.role));
  });

  const currentWorkspace = availableWorkspaces.find((ws) =>
    pathname.startsWith(ws.href)
  ) ?? availableWorkspaces[0];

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
        {currentWorkspace && <currentWorkspace.icon className="w-4 h-4" />}
        <span>{currentWorkspace?.label ?? "Dashboard"}</span>
        <ChevronDown className="w-4 h-4 text-text-muted" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 mt-2 w-48 bg-surface rounded-lg shadow-lg border border-border z-50 py-1">
            {availableWorkspaces.map((ws) => (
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
                <ws.icon className="w-4 h-4" />
                {ws.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
