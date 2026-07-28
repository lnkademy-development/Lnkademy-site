"use client";

import { useEffect, useState } from "react";
import { getUserRoles, type UserRole } from "@/actions/auth";

export function useUserRoles(): UserRole[] {
  const [roles, setRoles] = useState<UserRole[]>([]);

  useEffect(() => {
    getUserRoles().then(setRoles);
  }, []);

  return roles;
}
