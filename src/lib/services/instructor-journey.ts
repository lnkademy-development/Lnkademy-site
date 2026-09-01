import { db } from "@/lib/db";

// ─── Instructor Journey (Prompt 22) ─────────────────────
// A visual timeline computed on read from real data. There is no persisted
// "milestone log" — every entry is derived from the same live tables that
// drive the badge system (InstructorBadgeAward), the Hub programs
// (InstructorHubProgress), course lifecycle, service requests and reviews.

export type JourneyMilestoneKind =
  | "joined"
  | "trackAssigned"
  | "programCompleted"
  | "lessonCompleted"
  | "coursePublished"
  | "badgeEarned"
  | "serviceRequested"
  | "serviceCompleted"
  | "reviewReceived"
  | "studentCertified"
  | "hubAdditionalBonus";

export interface JourneyMilestone {
  id: string;
  kind: JourneyMilestoneKind;
  title: string;
  description: string;
  date: string;
  href: string | null;
}

export interface InstructorJourney {
  milestones: JourneyMilestone[];
  summary: {
    badges: number;
    programsCompleted: number;
    hubAdditionalCompleted: number;
    coursesPublished: number;
    serviceRequests: number;
    reviewsReceived: number;
    studentsCertified: number;
  };
}

function iso(date: Date): string {
  return date.toISOString();
}

export async function getInstructorJourney(userId: string): Promise<InstructorJourney> {
  const [profile, courseRows, badgeAwards, progressRows, serviceRows, reviewRows, certificateRows] =
    await Promise.all([
      db.instructorProfile.findUnique({ where: { userId } }),
      db.course.findMany({
        where: { instructorId: userId },
        select: { id: true, title: true, slug: true, status: true, publishedAt: true, createdAt: true },
      }),
      db.instructorBadgeAward.findMany({
        where: { instructorId: userId },
        orderBy: { awardedAt: "desc" },
        include: { badge: { select: { title: true, points: true } } },
      }),
      db.instructorHubProgress.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        include: {
          program: { select: { id: true, slug: true, title: true } },
          lesson: { select: { title: true } },
        },
      }),
      db.serviceRequest.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          serviceType: { select: { name: true } },
        },
      }),
      db.courseReview.findMany({
        where: { course: { instructorId: userId } },
        orderBy: { createdAt: "desc" },
        select: { id: true, rating: true, createdAt: true, course: { select: { title: true } } },
      }),
      db.certificate.count({
        where: { course: { instructorId: userId, status: "PUBLISHED" } },
      }),
    ]);

  const milestones: JourneyMilestone[] = [];

  // ── Joined the Hub ────────────────────────────────────
  if (profile) {
    milestones.push({
      id: `joined:${profile.userId}`,
      kind: "joined",
      title: "Joined the Instructor Hub",
      description: profile.bio
        ? "You became an instructor on the platform."
        : "You became an instructor on the platform.",
      date: iso(profile.createdAt),
      href: "/instructors/" + profile.userId,
    });
  }

  // ── Hub track assigned ────────────────────────────────
  if (profile?.hubTrack && profile.hubTrackAssignedAt) {
    const trackLabel =
      profile.hubTrack === "BEGINNER"
        ? "Beginner"
        : profile.hubTrack === "ADVANCED"
          ? "Advanced"
          : "Exempt";
    milestones.push({
      id: `track:${profile.userId}`,
      kind: "trackAssigned",
      title: `Hub track: ${trackLabel}`,
      description: profile.hubTrackReason ?? "Your learning track in the Hub was set.",
      date: iso(profile.hubTrackAssignedAt),
      href: "/dashboard/instructor/hub",
    });
  }

  // ── Hub program / lesson milestones ───────────────────
  const programCatalog = await db.learningProgram.findMany({
    where: { track: { not: "EXEMPT" } },
    select: {
      id: true,
      slug: true,
      title: true,
      isCore: true,
      modules: {
        where: { isExemptSkippable: false },
        select: {
          lessons: { where: { isRequired: true }, select: { id: true } },
        },
      },
    },
  });
  const requiredLessonIds = new Set<string>();
  const programRequiredCount = new Map<string, number>();
  for (const program of programCatalog) {
    let count = 0;
    for (const module of program.modules) {
      for (const lesson of module.lessons) {
        requiredLessonIds.add(lesson.id);
        count += 1;
      }
    }
    programRequiredCount.set(program.id, count);
  }

  const completedByProgram = new Map<string, number>();
  for (const p of progressRows) {
    if (p.state === "COMPLETED" && p.completedAt && requiredLessonIds.has(p.lessonId)) {
      milestones.push({
        id: `lesson:${p.id}`,
        kind: "lessonCompleted",
        title: `Completed: ${p.lesson.title}`,
        description: `Lesson in ${p.program.title}`,
        date: iso(p.completedAt),
        href: `/dashboard/instructor/hub/learning/${p.program.slug}`,
      });
    }
  }

  const doneByProgram = new Map<string, Date>();
  for (const p of progressRows) {
    if (!requiredLessonIds.has(p.lessonId)) continue;
    if (p.state !== "COMPLETED" && p.state !== "SKIPPED") continue;
    const doneAt = p.completedAt ?? p.skippedAt;
    if (!doneAt) continue;
    const existing = doneByProgram.get(p.programId);
    if (!existing || doneAt > existing) doneByProgram.set(p.programId, doneAt);
  }

  const catalogById = new Map(programCatalog.map((p) => [p.id, p]));
  const additionalCompleted = new Set<string>();
  for (const [programId, doneAt] of doneByProgram) {
    const required = programRequiredCount.get(programId) ?? 0;
    if (required <= 0) continue;
    const program = catalogById.get(programId);
    if (!program) continue;
    milestones.push({
      id: `program:${programId}`,
      kind: "programCompleted",
      title: `Program complete: ${program.title}`,
      description: "You finished all required lessons in this Hub program.",
      date: iso(doneAt),
      href: `/dashboard/instructor/hub/learning/${program.slug}`,
    });
    completedByProgram.set(programId, 1);

    // Finishing an ADDITIONAL (non-core) program earns a visibility/bonus nod.
    if (!program.isCore) {
      additionalCompleted.add(programId);
      milestones.push({
        id: `hubAdditional:${programId}`,
        kind: "hubAdditionalBonus",
        title: `Additional program bonus: ${program.title}`,
        description: "Completing an additional program boosts your standing and visibility.",
        date: iso(doneAt),
        href: `/dashboard/instructor/hub/learning/${program.slug}`,
      });
    }
  }

  // ── Published courses ─────────────────────────────────
  for (const c of courseRows) {
    const when = c.status === "PUBLISHED" ? c.publishedAt ?? c.createdAt : null;
    if (when) {
      milestones.push({
        id: `course:${c.id}`,
        kind: "coursePublished",
        title: `Course published: ${c.title}`,
        description: "Your course is now live on the marketplace.",
        date: iso(when),
        href: `/courses/${c.slug}`,
      });
    }
  }

  // ── Badges earned (tied to the badge system) ──────────
  for (const award of badgeAwards) {
    milestones.push({
      id: `badge:${award.id}`,
      kind: "badgeEarned",
      title: `Badge earned: ${award.badge.title}`,
      description: `+${award.badge.points} points · metric value ${award.metricValue}`,
      date: iso(award.awardedAt),
      href: `/dashboard/instructor?tab=badges`,
    });
  }

  // ── Service requests ──────────────────────────────────
  for (const r of serviceRows) {
    milestones.push({
      id: `svc:${r.id}`,
      kind: "serviceRequested",
      title: `Service request: ${r.serviceType.name}`,
      description: `Requested on ${r.createdAt.toLocaleDateString()} · status ${r.status.replace("_", " ")}`,
      date: iso(r.createdAt),
      href: `/dashboard/instructor/hub/requests`,
    });
    if ((r.status === "COMPLETED" || r.status === "CLOSED") && r.updatedAt) {
      milestones.push({
        id: `svcDone:${r.id}`,
        kind: "serviceCompleted",
        title: `Service delivered: ${r.serviceType.name}`,
        description: "Your service request was completed.",
        date: iso(r.updatedAt),
        href: `/dashboard/instructor/hub/requests`,
      });
    }
  }

  // ── Reviews received ──────────────────────────────────
  for (const review of reviewRows) {
    milestones.push({
      id: `review:${review.id}`,
      kind: "reviewReceived",
      title: `New ${review.rating}★ review`,
      description: `On ${review.course.title}`,
      date: iso(review.createdAt),
      href: `/dashboard/instructor/analytics`,
    });
  }

  // ── Students certified ────────────────────────────────
  const certified = await db.certificate.findMany({
    where: { course: { instructorId: userId, status: "PUBLISHED" } },
    orderBy: { issuedAt: "desc" },
    take: 5,
    select: { issuedAt: true, course: { select: { title: true } } },
  });
  for (const cert of certified) {
    milestones.push({
      id: `cert:${cert.issuedAt.getTime()}:${cert.course.title}`,
      kind: "studentCertified",
      title: "Student certified",
      description: `A student earned a certificate in ${cert.course.title}`,
      date: iso(cert.issuedAt),
      href: "/dashboard/instructor/analytics",
    });
  }

  milestones.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    milestones: milestones.slice(0, 60),
    summary: {
      badges: badgeAwards.length,
      programsCompleted: completedByProgram.size,
      hubAdditionalCompleted: additionalCompleted.size,
      coursesPublished: courseRows.filter((c) => c.status === "PUBLISHED").length,
      serviceRequests: serviceRows.length,
      reviewsReceived: reviewRows.length,
      studentsCertified: certificateRows,
    },
  };
}
