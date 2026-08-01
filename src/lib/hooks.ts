"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getUserRoles, type UserRole } from "@/actions/auth";
import {
  can as canAction,
  type Action,
  type Role,
  type ScopeType,
  type UserWithRoles,
} from "@/lib/permissions";

export function useUserRoles(): UserRole[] {
  const [roles, setRoles] = useState<UserRole[]>([]);

  useEffect(() => {
    getUserRoles().then(setRoles);
  }, []);

  return roles;
}

export interface UsePermission {
  can: (action: Action) => boolean;
  ready: boolean;
  roles: UserRole[];
}

export function usePermission(): UsePermission {
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getUserRoles().then((loaded) => {
      if (cancelled) return;
      setRoles(loaded);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const user = useMemo<UserWithRoles>(
    () => ({
      id: "",
      roleAssignments: roles.map((r) => ({
        role: r.role as Role,
        scopeType: r.scopeType as ScopeType,
        scopeId: r.scopeId,
        revokedAt: null,
      })),
    }),
    [roles]
  );

  const can = useCallback((action: Action) => canAction(user, action), [user]);

  return { can, ready, roles };
}
