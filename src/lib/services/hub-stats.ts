import { db } from "@/lib/db";

// ─── Hub Statistics (Prompt 22) ─────────────────────────
// All figures are computed live from real data — no cached counters.

export interface TrackDistribution {
  track: string;
  count: number;
}

export interface ProgramCompletionStat {
  programId: string;
  slug: string;
  title: string;
  track: string;
  status: string;
  totalInstructors: number;
  completedCount: number;
  completionRate: number;
}

export interface ServiceRequestStat {
  label: string;
  requestCount: number;
}

export interface TurnaroundStat {
  avgDays: number | null;
  samples: number;
}

export interface IntentMatchStat {
  ruleKey: string | null;
  matches: number;
}

export interface CorrelationPair {
  usedServices: boolean;
  instructors: number;
  avgRating: number;
  avgStudents: number;
  avgCourses: number;
}

export interface HubOverviewStats {
  tracks: TrackDistribution[];
  instructorsWithTrack: number;
  programs: { total: number; published: number; comingSoon: number };
  resources: number;
  partners: { total: number; active: number };
  serviceTypes: number;
  serviceRequests: { total: number; open: number; completed: number };
  avgTurnaround: TurnaroundStat;
}

export async function getHubOverviewStats(): Promise<HubOverviewStats> {
  const [
    trackRows,
    programRows,
    resourceCount,
    partnerRows,
    serviceTypeCount,
    requestRows,
    turnaroundRows,
  ] = await Promise.all([
    db.instructorProfile.groupBy({ by: ["hubTrack"], _count: { _all: true } }),
    db.learningProgram.groupBy({ by: ["status"], where: { track: { not: "EXEMPT" } }, _count: { _all: true } }),
    db.resourceLibraryItem.count({ where: { isActive: true } }),
    db.partnerProfile.groupBy({ by: ["isActive"], _count: { _all: true } }),
    db.serviceType.count({ where: { isActive: true } }),
    db.serviceRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    db.serviceRequest.findMany({
      where: { status: { in: ["COMPLETED", "CLOSED"] } },
      select: { createdAt: true, updatedAt: true },
    }),
  ]);

  const tracks: TrackDistribution[] = trackRows
    .filter((r) => r.hubTrack !== null)
    .map((r) => ({ track: r.hubTrack as string, count: r._count._all }))
    .sort((a, b) => b.count - a.count);

  const requestStatusCounts = new Map(requestRows.map((r) => [r.status, r._count._all]));
  const requestTotal = requestStatusCounts.size > 0
    ? Array.from(requestStatusCounts.values()).reduce((s, n) => s + n, 0)
    : 0;
  const openStatuses = new Set(["REQUESTED", "UNDER_REVIEW", "SENT_TO_PARTNER", "ACCEPTED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"]);
  const openCount = Array.from(requestStatusCounts.entries())
    .filter(([status]) => openStatuses.has(status))
    .reduce((s, [, n]) => s + n, 0);
  const completedCount =
    (requestStatusCounts.get("COMPLETED") ?? 0) + (requestStatusCounts.get("CLOSED") ?? 0);

  const turnaroundSamples = turnaroundRows
    .map((r) => (r.updatedAt.getTime() - r.createdAt.getTime()) / 86_400_000)
    .filter((d) => d >= 0);

  return {
    tracks,
    instructorsWithTrack: tracks.reduce((s, t) => s + t.count, 0),
    programs: {
      total: programRows.reduce((s, r) => s + r._count._all, 0),
      published: programRows.find((r) => r.status === "PUBLISHED")?._count._all ?? 0,
      comingSoon: programRows.find((r) => r.status === "DRAFT")?._count._all ?? 0,
    },
    resources: resourceCount,
    partners: {
      total: partnerRows.reduce((s, r) => s + r._count._all, 0),
      active: partnerRows.find((r) => r.isActive)?._count._all ?? 0,
    },
    serviceTypes: serviceTypeCount,
    serviceRequests: {
      total: requestTotal,
      open: openCount,
      completed: completedCount,
    },
    avgTurnaround: {
      avgDays: turnaroundSamples.length > 0
        ? Math.round((turnaroundSamples.reduce((s, d) => s + d, 0) / turnaroundSamples.length) * 100) / 100
        : null,
      samples: turnaroundSamples.length,
    },
  };
}

export async function getTopServiceTypes(limit = 5): Promise<ServiceRequestStat[]> {
  const rows = await db.serviceRequest.groupBy({
    by: ["serviceTypeId"],
    _count: { _all: true },
    orderBy: { _count: { serviceTypeId: "desc" } },
    take: limit,
  });
  const ids = rows.map((r) => r.serviceTypeId);
  const types = ids.length > 0
    ? await db.serviceType.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const byId = new Map(types.map((t) => [t.id, t.name]));
  return rows.map((r) => ({ label: byId.get(r.serviceTypeId) ?? "Unknown", requestCount: r._count._all }));
}

export async function getTopPartners(limit = 5): Promise<ServiceRequestStat[]> {
  const rows = await db.serviceRequest.groupBy({
    by: ["partnerId"],
    _count: { _all: true },
    orderBy: { _count: { partnerId: "desc" } },
    take: limit,
  });
  const ids = rows.map((r) => r.partnerId);
  const partners = ids.length > 0
    ? await db.partnerProfile.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const byId = new Map(partners.map((p) => [p.id, p.name]));
  return rows.map((r) => ({ label: byId.get(r.partnerId) ?? "Unknown", requestCount: r._count._all }));
}

export async function getAvgTurnaround(): Promise<TurnaroundStat> {
  const rows = await db.serviceRequest.findMany({
    where: { status: { in: ["COMPLETED", "CLOSED"] } },
    select: { createdAt: true, updatedAt: true },
  });
  const samples = rows
    .map((r) => (r.updatedAt.getTime() - r.createdAt.getTime()) / 86_400_000)
    .filter((d) => d >= 0);
  return {
    avgDays: samples.length > 0
      ? Math.round((samples.reduce((s, d) => s + d, 0) / samples.length) * 100) / 100
      : null,
    samples: samples.length,
  };
}

export async function getProgramCompletionStats(): Promise<ProgramCompletionStat[]> {
  const programs = await db.learningProgram.findMany({
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
    where: { track: { not: "EXEMPT" } },
    select: {
      id: true,
      slug: true,
      title: true,
      track: true,
      status: true,
      modules: {
        select: {
          isExemptSkippable: true,
          lessons: { select: { id: true, isRequired: true } },
        },
      },
    },
  });
  if (programs.length === 0) return [];

  // Instructors with a hub track who have any progress in a program.
  const progressRows = await db.instructorHubProgress.findMany({
    select: { programId: true, userId: true, lessonId: true, state: true },
  });
  const progressByProgram = new Map<string, { userId: string; lessonId: string; state: string }[]>();
  for (const p of progressRows) {
    const arr = progressByProgram.get(p.programId) ?? [];
    arr.push(p);
    progressByProgram.set(p.programId, arr);
  }

  const results: ProgramCompletionStat[] = [];
  for (const program of programs) {
    const requiredLessonIds = new Set<string>();
    for (const module of program.modules) {
      if (module.isExemptSkippable) continue;
      for (const lesson of module.lessons) {
        if (lesson.isRequired) requiredLessonIds.add(lesson.id);
      }
    }

    const rows = progressByProgram.get(program.id) ?? [];
    const users = new Set(rows.map((r) => r.userId));
    let completedCount = 0;
    for (const userId of users) {
      const userLessons = rows.filter((r) => r.userId === userId);
      const done = userLessons.filter(
        (r) => requiredLessonIds.has(r.lessonId) && (r.state === "COMPLETED" || r.state === "SKIPPED")
      ).length;
      if (requiredLessonIds.size > 0 && done >= requiredLessonIds.size) completedCount += 1;
    }

    results.push({
      programId: program.id,
      slug: program.slug,
      title: program.title,
      track: program.track,
      status: program.status,
      totalInstructors: users.size,
      completedCount,
      completionRate: users.size > 0 ? Math.round((completedCount / users.size) * 100) / 100 : 0,
    });
  }
  return results;
}

export async function getIntentMatchStats(limit = 8): Promise<IntentMatchStat[]> {
  const logs = await db.auditLog.findMany({
    where: { action: "hub.assistant.chat" },
    select: { details: true },
    take: 500,
    orderBy: { createdAt: "desc" },
  });

  const counts = new Map<string, number>();
  let unmatched = 0;
  for (const log of logs) {
    const details = (log.details ?? {}) as Record<string, unknown>;
    if (details.matched !== true || typeof details.intent !== "string") {
      unmatched += 1;
      continue;
    }
    counts.set(details.intent, (counts.get(details.intent) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);

  return [
    ...sorted.map(([ruleKey, matches]) => ({ ruleKey, matches })),
    ...(unmatched > 0 ? [{ ruleKey: null, matches: unmatched }] : []),
  ];
}

export async function getServiceUsageCorrelation(): Promise<{
  used: CorrelationPair;
  unused: CorrelationPair;
  samples: number;
}> {
  const instructors = await db.user.findMany({
    where: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
    select: { id: true },
  });
  const ids = instructors.map((i) => i.id);
  if (ids.length === 0) {
    return {
      used: { usedServices: true, instructors: 0, avgRating: 0, avgStudents: 0, avgCourses: 0 },
      unused: { usedServices: false, instructors: 0, avgRating: 0, avgStudents: 0, avgCourses: 0 },
      samples: 0,
    };
  }

  const [requestRows, courseRows] = await Promise.all([
    db.serviceRequest.findMany({
      where: { userId: { in: ids } },
      select: { userId: true },
      distinct: ["userId"],
    }),
    db.course.findMany({
      where: { instructorId: { in: ids } },
      select: { instructorId: true, status: true, averageRating: true, enrolledCount: true },
    }),
  ]);

  const usedIds = new Set(requestRows.map((r) => r.userId));
  const coursesByInstructor = new Map<string, typeof courseRows>();
  for (const c of courseRows) {
    const arr = coursesByInstructor.get(c.instructorId) ?? [];
    arr.push(c);
    coursesByInstructor.set(c.instructorId, arr);
  }

  const summarize = (usedServices: boolean, filter: (id: string) => boolean): CorrelationPair => {
    const memberIds = ids.filter(filter);
    let avgRatingSum = 0;
    let avgStudentsSum = 0;
    let courseCountSum = 0;
    let ratedInstructors = 0;
    for (const id of memberIds) {
      const courses = (coursesByInstructor.get(id) ?? []).filter((c) => c.status === "PUBLISHED");
      if (courses.length === 0) continue;
      courseCountSum += courses.length;
      const ratingSum = courses.reduce((s, c) => s + c.averageRating, 0);
      const studentSum = courses.reduce((s, c) => s + c.enrolledCount, 0);
      avgRatingSum += ratingSum / courses.length;
      avgStudentsSum += studentSum / courses.length;
      ratedInstructors += 1;
    }
    return {
      usedServices,
      instructors: memberIds.length,
      avgRating: ratedInstructors > 0 ? Math.round((avgRatingSum / ratedInstructors) * 100) / 100 : 0,
      avgStudents: ratedInstructors > 0 ? Math.round(avgStudentsSum / ratedInstructors) : 0,
      avgCourses: ratedInstructors > 0 ? Math.round((courseCountSum / ratedInstructors) * 100) / 100 : 0,
    };
  };

  return {
    used: summarize(true, (id) => usedIds.has(id)),
    unused: summarize(false, (id) => !usedIds.has(id)),
    samples: ids.length,
  };
}
