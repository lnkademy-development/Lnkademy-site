"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hasRole, getUserWithRoles } from "@/lib/authorization";
import { getInstructorJourney, type InstructorJourney } from "@/lib/services/instructor-journey";

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id };
}

export async function getMyInstructorJourney(): Promise<InstructorJourney> {
  const { userId } = await requireInstructorSession();
  return getInstructorJourney(userId);
}

/** Latest lesson progress timestamp — used to badge "just now" milestones. */
export async function getLastHubActivity(): Promise<string | null> {
  const { userId } = await requireInstructorSession();
  const last = await db.instructorHubProgress.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true },
  });
  return last ? last.updatedAt.toISOString() : null;
}
