"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getUserRoles, getMyAdminPageGrants, type UserRole } from "@/actions/auth";
import { getFeatureFlagMap } from "@/actions/feature-flags";
import {
  can as canAction,
  canAdminPage as canAdminPageAction,
  isSuperAdmin as isSuperAdminAction,
  type Action,
  type Role,
  type ScopeType,
  type UserWithRoles,
} from "@/lib/permissions";

export interface UsePermission {
  can: (action: Action) => boolean;
  ready: boolean;
  roles: UserRole[];
  adminPageGrants: string[];
  isSuperAdmin: boolean;
  canAdminPage: (page: string) => boolean;
}

export function usePermission(): UsePermission {
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [adminPageGrants, setAdminPageGrants] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getUserRoles(), getMyAdminPageGrants()]).then(([loaded, grants]) => {
      if (cancelled) return;
      setRoles(loaded);
      setAdminPageGrants(grants);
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
  const canAdminPage = useCallback(
    (page: string) => canAdminPageAction(user, page, adminPageGrants),
    [user, adminPageGrants]
  );
  const isSuperAdmin = isSuperAdminAction(user);

  return { can, ready, roles, adminPageGrants, isSuperAdmin, canAdminPage };
}

export interface UseFeatureFlags {
  isEnabled: (key: string) => boolean | null;
  ready: boolean;
}

export function useFeatureFlags(): UseFeatureFlags {
  const [flags, setFlags] = useState<Record<string, boolean> | null>(null);

  useEffect(() => {
    let cancelled = false;
    getFeatureFlagMap().then((map) => {
      if (cancelled) return;
      setFlags(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const isEnabled = useCallback(
    (key: string) => {
      if (flags == null) return null;
      return flags[key] ?? false;
    },
    [flags]
  );

  return { isEnabled, ready: flags != null };
}
