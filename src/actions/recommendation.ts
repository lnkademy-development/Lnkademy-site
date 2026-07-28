"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { getRecommendedCourses } from "@/lib/services/recommendation";

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "enrollment.create")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

export async function getRecommendedCoursesForDashboard(limit: number = 6) {
  const { userId } = await requireStudentSession();
  const recs = await getRecommendedCourses(userId, limit);
  return recs.map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    thumbnailUrl: r.thumbnailUrl,
    averageRating: r.averageRating,
    enrolledCount: r.enrolledCount,
    price: r.price != null ? Number(r.price) : null,
    compositeScore: r.compositeScore,
    categoryName: r.category?.name ?? null,
  }));
}

export async function getMyPendingPeerReviews() {
  const { userId } = await requireStudentSession();

  const submissions = await db.projectSubmission.findMany({
    where: {
      courseId: {
        in: (
          await db.enrollment.findMany({
            where: { userId, status: "ACTIVE" },
            select: { courseId: true },
          })
        ).map((e) => e.courseId),
      },
      status: "SUBMITTED",
    },
    select: {
      id: true,
      title: true,
      submittedAt: true,
      course: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true } },
      reviews: { select: { reviewerId: true } },
    },
    orderBy: { submittedAt: "desc" },
  });

  const pending = submissions.filter(
    (s) =>
      s.user.id !== userId &&
      s.reviews.length < 3 &&
      !s.reviews.some((r) => r.reviewerId === userId)
  );

  return pending.map((s) => ({
    id: s.id,
    title: s.title,
    submittedAt: s.submittedAt,
    courseTitle: s.course.title,
    courseSlug: s.course.slug,
    authorName: s.user.name,
    reviewCount: s.reviews.length,
  }));
}

export async function getMyNotifications(limit: number = 5) {
  const { userId } = await requireStudentSession();
  return db.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      title: true,
      body: true,
      read: true,
      createdAt: true,
      link: true,
    },
  });
}
