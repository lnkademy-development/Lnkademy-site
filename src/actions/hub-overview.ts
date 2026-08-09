"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { hasRole, getUserWithRoles } from "@/lib/authorization";
import {
  computeUnlockedTracks,
  summarizeProgramCompletion,
  isLessonDone,
  type HubLessonProgressView,
} from "@/lib/services/learning-center";
import { SERVICE_REQUEST_TERMINAL_STATUSES } from "@/lib/services/service-request-state";
import type {
  InstructorHubTrack,
  ServiceRequestStatus,
} from "@prisma/client";

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id };
}

export interface InstructorHubSnapshot {
  track: InstructorHubTrack | null;
  hasTrack: boolean;
  hubTrackReason: string | null;
  hubTrackAssignedAt: Date | null;
  nextProgram: {
    slug: string;
    title: string;
    completedLessons: number;
    requiredLessons: number;
    skippedLessons: number;
    completed: boolean;
    availability: "available" | "comingSoon" | "locked";
    nextLessonTitle: string | null;
  } | null;
  activeRequests: {
    id: string;
    requestNumber: string;
    serviceName: string;
    partnerName: string;
    status: ServiceRequestStatus;
    updatedAt: Date;
  }[];
  newResource: {
    id: string;
    title: string;
    categoryName: string | null;
    downloadCount: number;
  } | null;
}

/**
 * Everything the Instructor Dashboard's Hub entry card needs, in one call.
 * Derived live from the DB (no cached counters): the instructor's track, the
 * single most-relevant next program milestone, any active service requests,
 * and the most recently published resource — real H6/H7 data, never placeholders.
 */
export async function getInstructorHubSnapshot(): Promise<InstructorHubSnapshot> {
  const { userId } = await requireInstructorSession();

  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { hubTrack: true, hubTrackReason: true, hubTrackAssignedAt: true },
  });

  if (!profile?.hubTrack) {
    return {
      track: null,
      hasTrack: false,
      hubTrackReason: null,
      hubTrackAssignedAt: null,
      nextProgram: null,
      activeRequests: [],
      newResource: null,
    };
  }

  const [programs, progressRows, activeRequests, newResource] = await Promise.all([
    db.learningProgram.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        track: true,
        status: true,
        modules: {
          orderBy: { sortOrder: "asc" },
          select: {
            title: true,
            isExemptSkippable: true,
            lessons: {
              orderBy: { sortOrder: "asc" },
              select: { id: true, title: true, type: true, isRequired: true },
            },
          },
        },
      },
    }),
    db.instructorHubProgress.findMany({
      where: { userId },
      select: { lessonId: true, state: true, watchedDurationSec: true },
    }),
    db.serviceRequest.findMany({
      where: {
        userId,
        status: { notIn: [...SERVICE_REQUEST_TERMINAL_STATUSES, "COMPLETED"] },
      },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: {
        id: true,
        status: true,
        updatedAt: true,
        serviceType: { select: { name: true } },
        partner: { select: { name: true } },
      },
    }),
    db.resourceLibraryItem.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        downloadCount: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  const progressMap = new Map<string, HubLessonProgressView>();
  for (const r of progressRows) {
    progressMap.set(r.lessonId, {
      lessonId: r.lessonId,
      state: r.state,
      watchedDurationSec: r.watchedDurationSec,
    });
  }

  const completionBySlug: Record<string, boolean> = {};
  const summaries = new Map<string, ReturnType<typeof summarizeProgramCompletion>>();
  for (const p of programs) {
    const s = summarizeProgramCompletion(
      { slug: p.slug, track: p.track, modules: p.modules },
      profile.hubTrack,
      progressMap,
    );
    summaries.set(p.slug, s);
    completionBySlug[p.slug] = s.completed;
  }

  const unlocked = computeUnlockedTracks(profile.hubTrack, completionBySlug);
  const isUnlocked = (track: string) => unlocked.includes(track as InstructorHubTrack);

  type ProgramShape = (typeof programs)[number];
  const views: {
    slug: string;
    title: string;
    track: InstructorHubTrack;
    availability: "available" | "comingSoon" | "locked";
    summary: ReturnType<typeof summarizeProgramCompletion>;
    modules: ProgramShape["modules"];
  }[] = programs.map((p) => ({
    slug: p.slug,
    title: p.title,
    track: p.track,
    availability: isUnlocked(p.track)
      ? p.status === "PUBLISHED"
        ? "available"
        : "comingSoon"
      : "locked",
    summary: summaries.get(p.slug)!,
    modules: p.modules,
  }));

  // Most relevant next milestone: prefer an in-progress (not completed)
  // available program, own track first, then highest completion ratio.
  const available = views.filter((v) => v.availability === "available");
  const candidates = (available.length > 0 ? available : views).filter(
    (v) => v.summary.requiredLessons > 0,
  );
  const score = (v: (typeof views)[number]) => {
    const isOwnTrack = v.track === profile.hubTrack ? 0 : 1;
    const pct = v.summary.requiredLessons === 0 ? 0 : v.summary.completedLessons / v.summary.requiredLessons;
    return isOwnTrack * 100 - pct * (v.summary.completed ? 0 : 1);
  };
  const next = [...candidates]
    .sort((a, b) => score(a) - score(b))
    .find((v) => !v.summary.completed) ?? [...candidates].sort((a, b) => score(a) - score(b))[0];

  let nextProgram: InstructorHubSnapshot["nextProgram"] = null;
  if (next) {
    let nextLessonTitle: string | null = null;
    for (const module of next.modules) {
      const exempt =
        profile.hubTrack === "EXEMPT" && module.isExemptSkippable;
      if (exempt) continue;
      for (const lesson of module.lessons) {
        if (!lesson.isRequired) continue;
        if (!isLessonDone(progressMap.get(lesson.id)?.state)) {
          nextLessonTitle = lesson.title;
          break;
        }
      }
      if (nextLessonTitle) break;
    }
    nextProgram = {
      slug: next.slug,
      title: next.title,
      completedLessons: next.summary.completedLessons,
      requiredLessons: next.summary.requiredLessons,
      skippedLessons: next.summary.skippedLessons,
      completed: next.summary.completed,
      availability: next.availability,
      nextLessonTitle,
    };
  }

  return {
    track: profile.hubTrack,
    hasTrack: true,
    hubTrackReason: profile.hubTrackReason,
    hubTrackAssignedAt: profile.hubTrackAssignedAt,
    nextProgram,
    activeRequests: activeRequests.map((r) => ({
      id: r.id,
      requestNumber: r.id.slice(0, 8).toUpperCase(),
      serviceName: r.serviceType.name,
      partnerName: r.partner.name,
      status: r.status,
      updatedAt: r.updatedAt,
    })),
    newResource: newResource
      ? {
          id: newResource.id,
          title: newResource.title,
          categoryName: newResource.category?.name ?? null,
          downloadCount: newResource.downloadCount,
        }
      : null,
  };
}
