import { db } from "@/lib/db";
import type { UserWithRoles } from "./permissions";

export * from "./permissions";

export async function getUserWithRoles(userId: string): Promise<UserWithRoles | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roleAssignments: {
        where: { revokedAt: null },
        select: {
          role: true,
          scopeType: true,
          scopeId: true,
          revokedAt: true,
        },
      },
    },
  });

  return user as UserWithRoles | null;
}
