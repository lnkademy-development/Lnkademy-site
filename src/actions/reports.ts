"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import {
  createPdfDocument,
  addHeader,
  addTable,
  addBarChart,
  addFooter,
  formatCurrency,
  formatDate,
} from "@/lib/pdf/reports";

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "superadmin.reports.generate")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

// ─── Platform Overview Report ────────────────────────────

export async function generatePlatformOverviewReport(dateRange?: {
  start: string;
  end: string;
}): Promise<{ pdf: string; filename: string }> {
  await requireSuperAdminSession();

  const whereDate = dateRange
    ? {
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end + "T23:59:59.999Z"),
        },
      }
    : {};

  const [
    totalUsers,
    newUsers,
    totalEnrollments,
    newEnrollments,
    totalCourses,
    publishedCourses,
    totalCertificates,
    walletBalance,
    topUpSum,
    payoutSum,
    topCourses,
    topInstructors,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: whereDate }),
    db.enrollment.count(),
    db.enrollment.count({ where: { ...whereDate, enrolledAt: whereDate.createdAt ? undefined : undefined } }),
    db.course.count(),
    db.course.count({ where: { status: "PUBLISHED" } }),
    db.certificate.count(),
    db.wallet.aggregate({ _sum: { balance: true } }),
    db.walletLedgerEntry.aggregate({ where: { type: "TOP_UP", ...whereDate }, _sum: { amount: true } }),
    db.walletLedgerEntry.aggregate({ where: { type: "PAYOUT", ...whereDate }, _sum: { amount: true } }),
    db.course.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, title: true, enrolledCount: true, averageRating: true },
      orderBy: { enrolledCount: "desc" },
      take: 5,
    }),
    db.instructorProfile.findMany({
      select: {
        userId: true,
        user: { select: { name: true } },
        totalStudents: true,
        averageRating: true,
        publishedCourses: true,
      },
      orderBy: { totalStudents: "desc" },
      take: 5,
    }),
  ]);

  const doc = createPdfDocument("landscape");
  let y = addHeader(doc, "Platform Overview Report", dateRange);

  y = addTable(doc, ["Metric", "Value"], [
    ["Total Users", totalUsers],
    ["New Users (period)", newUsers],
    ["Total Enrollments", totalEnrollments],
    ["Total Courses", `${totalCourses} (${publishedCourses} published)`],
    ["Certificates Issued", totalCertificates],
    ["Platform Wallet Balance", formatCurrency(Number(walletBalance._sum.balance ?? 0))],
    ["Total Top-ups (period)", formatCurrency(Number(topUpSum._sum.amount ?? 0))],
    ["Total Payouts (period)", formatCurrency(Number(payoutSum._sum.amount ?? 0))],
  ], y);

  y += 12;
  y = addBarChart(doc, topCourses.map((c) => ({ label: c.title.slice(0, 10), value: c.enrolledCount })), y, {
    title: "Top 5 Courses by Enrollment",
    maxWidth: 180,
  });

  y += 4;
  y = addTable(
    doc,
    ["Instructor", "Students", "Rating", "Courses"],
    topInstructors.map((i) => [
      i.user.name,
      i.totalStudents,
      Number(i.averageRating).toFixed(1),
      i.publishedCourses,
    ]),
    y
  );

  addFooter(doc, 1);

  const pdfBase64 = doc.output("datauristring").split(",")[1];
  return { pdf: pdfBase64, filename: `platform-overview-${Date.now()}.pdf` };
}

// ─── Per-Instructor Report ───────────────────────────────

export async function generateInstructorReport(
  instructorId: string,
  dateRange?: { start: string; end: string }
): Promise<{ pdf: string; filename: string }> {
  await requireSuperAdminSession();

  const instructor = await db.user.findUnique({
    where: { id: instructorId },
    include: {
      instructorProfile: true,
      coursesCreated: {
        select: {
          id: true,
          title: true,
          enrolledCount: true,
          averageRating: true,
          price: true,
          status: true,
        },
      },
    },
  });
  if (!instructor) throw new Error("NOT_FOUND: Instructor not found");

  const walletEntries = await db.walletLedgerEntry.findMany({
    where: {
      wallet: { userId: instructorId },
      type: { in: ["INSTRUCTOR_EARNING", "PAYOUT"] },
      ...(dateRange
        ? {
            createdAt: {
              gte: new Date(dateRange.start),
              lte: new Date(dateRange.end + "T23:59:59.999Z"),
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  const payouts = await db.payoutRequest.findMany({
    where: { userId: instructorId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const doc = createPdfDocument("landscape");
  let y = addHeader(doc, `Instructor Report — ${instructor.name}`, dateRange);

  y = addTable(doc, ["Detail", "Value"], [
    ["Name", instructor.name ?? "N/A"],
    ["Email", instructor.email],
    ["Bio", instructor.instructorProfile?.bio?.slice(0, 80) ?? "N/A"],
    ["Total Students", instructor.instructorProfile?.totalStudents ?? 0],
    ["Average Rating", Number(instructor.instructorProfile?.averageRating ?? 0).toFixed(1)],
    ["Published Courses", instructor.instructorProfile?.publishedCourses ?? 0],
  ], y);

  y += 10;
  y = addTable(
    doc,
    ["Course", "Students", "Rating", "Price", "Status"],
    instructor.coursesCreated.map((c) => [
      c.title.slice(0, 30),
      c.enrolledCount,
      Number(c.averageRating).toFixed(1),
      formatCurrency(Number(c.price ?? 0)),
      c.status,
    ]),
    y
  );

  y += 10;
  const earnings = walletEntries.filter((e) => e.type === "INSTRUCTOR_EARNING");
  const payoutEntries = walletEntries.filter((e) => e.type === "PAYOUT");
  y = addTable(doc, ["Financial Summary", "Amount"], [
    ["Total Earnings", formatCurrency(earnings.reduce((s, e) => s + Number(e.amount), 0))],
    ["Total Payouts", formatCurrency(Math.abs(payoutEntries.reduce((s, e) => s + Number(e.amount), 0)))],
    ["Net Balance", formatCurrency(earnings.reduce((s, e) => s + Number(e.amount), 0) + payoutEntries.reduce((s, e) => s + Number(e.amount), 0))],
  ], y);

  y += 10;
  if (payouts.length > 0) {
    y = addTable(
      doc,
      ["Date", "Amount", "Status", "Method"],
      payouts.map((p) => [
        formatDate(p.createdAt),
        formatCurrency(Number(p.amount)),
        p.status,
        p.paymentMethod,
      ]),
      y
    );
  }

  addFooter(doc, 1);

  const pdfBase64 = doc.output("datauristring").split(",")[1];
  return { pdf: pdfBase64, filename: `instructor-${instructorId.slice(0, 8)}-${Date.now()}.pdf` };
}

// ─── Per-Course Report ───────────────────────────────────

export async function generateCourseReport(
  courseId: string
): Promise<{ pdf: string; filename: string }> {
  await requireSuperAdminSession();

  const course = await db.course.findUnique({
    where: { id: courseId },
    include: {
      instructor: { select: { id: true, name: true } },
      category: { select: { name: true } },
      _count: { select: { enrollments: true, reviews: true, modules: true } },
    },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const [enrollmentsByStatus, revenue, ratingsDistribution, discussions, messages] = await Promise.all([
    db.enrollment.groupBy({
      by: ["status"],
      where: { courseId },
      _count: { id: true },
    }),
    db.walletLedgerEntry.aggregate({
      where: { type: "ENROLLMENT_PURCHASE", referenceType: "Enrollment" },
      _sum: { amount: true },
    }),
    db.courseReview.findMany({
      where: { courseId },
      select: { rating: true },
    }),
    db.discussionChannel.findMany({
      where: { courseId },
      include: { _count: { select: { messages: true } } },
    }),
    db.discussionMessage.count({
      where: { channel: { courseId } },
    }),
  ]);

  const pinnedMessages = await db.discussionMessage.count({
    where: { channel: { courseId }, isPinned: true },
  });

  const doc = createPdfDocument("landscape");
  let y = addHeader(doc, `Course Report — ${course.title}`);

  y = addTable(doc, ["Detail", "Value"], [
    ["Title", course.title],
    ["Instructor", course.instructor.name ?? "N/A"],
    ["Category", course.category?.name ?? "N/A"],
    ["Level", course.level],
    ["Price", formatCurrency(Number(course.price ?? 0))],
    ["Total Enrollments", course._count.enrollments],
    ["Total Reviews", course._count.reviews],
    ["Total Modules", course._count.modules],
    ["Average Rating", Number(course.averageRating).toFixed(1)],
  ], y);

  y += 10;
  const statusRows = enrollmentsByStatus.map((e) => [e.status, e._count.id]);
  y = addTable(doc, ["Enrollment Status", "Count"], statusRows, y);

  y += 10;
  const ratingCounts = new Map<number, number>();
  for (const r of ratingsDistribution) {
    const rating = Math.round(r.rating);
    ratingCounts.set(rating, (ratingCounts.get(rating) ?? 0) + 1);
  }
  const ratingsData = Array.from(ratingCounts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([rating, count]) => ({ label: `${rating}`, value: count }));
  y = addBarChart(doc, ratingsData, y, { title: "Ratings Distribution", maxWidth: 140 });

  y += 4;
  y = addTable(doc, ["Community Metric", "Value"], [
    ["Discussion Channels", discussions.length],
    ["Total Messages", messages],
    ["Pinned Messages", pinnedMessages],
    ["Revenue (Enrollments)", formatCurrency(Number(revenue._sum.amount ?? 0))],
  ], y);

  const completionCount = enrollmentsByStatus.find((e) => e.status === "COMPLETED")?._count.id ?? 0;
  const totalEnrolled = course._count.enrollments;
  const completionRate = totalEnrolled > 0 ? ((completionCount / totalEnrolled) * 100).toFixed(1) : "0";

  y += 8;
  y = addTable(doc, ["Funnel Metric", "Value"], [
    ["Started (ACTIVE)", enrollmentsByStatus.find((e) => e.status === "ACTIVE")?._count.id ?? 0],
    ["Completed", completionCount],
    ["Completion Rate", `${completionRate}%`],
  ], y);

  addFooter(doc, 1);

  const pdfBase64 = doc.output("datauristring").split(",")[1];
  return { pdf: pdfBase64, filename: `course-${courseId.slice(0, 8)}-${Date.now()}.pdf` };
}

// ─── Financial Report ────────────────────────────────────

export async function generateFinancialReport(dateRange?: {
  start: string;
  end: string;
}): Promise<{ pdf: string; filename: string }> {
  await requireSuperAdminSession();

  const dateFilter = dateRange
    ? {
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end + "T23:59:59.999Z"),
        },
      }
    : {};

  const [topUpTotal, payoutTotal, enrollmentTotal, earningTotal, adminCreditTotal, platformCommissionTotal, walletBalance, pendingPayouts, promoPurchases] =
    await Promise.all([
      db.walletLedgerEntry.aggregate({
        where: { type: "TOP_UP", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.walletLedgerEntry.aggregate({
        where: { type: "PAYOUT", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.walletLedgerEntry.aggregate({
        where: { type: "ENROLLMENT_PURCHASE", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.walletLedgerEntry.aggregate({
        where: { type: "INSTRUCTOR_EARNING", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.walletLedgerEntry.aggregate({
        where: { type: "ADMIN_ADJUSTMENT", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.walletLedgerEntry.aggregate({
        where: { type: "PLATFORM_COMMISSION", ...dateFilter },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.wallet.aggregate({ _sum: { balance: true } }),
      db.payoutRequest.aggregate({
        where: { status: { in: ["PENDING_APPROVAL", "APPROVED"] } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      db.promoCodePurchase.findMany({
        where: { status: "APPROVED" },
        select: { packagePrice: true, createdAt: true },
      }),
    ]);

  const totalTopUp = Number(topUpTotal._sum.amount ?? 0);
  const totalPayout = Math.abs(Number(payoutTotal._sum.amount ?? 0));
  const totalEnrollment = Number(enrollmentTotal._sum.amount ?? 0);
  const totalEarning = Number(earningTotal._sum.amount ?? 0);
  const totalAdminCredits = Number(adminCreditTotal._sum.amount ?? 0);
  const settledCommission = Number(platformCommissionTotal._sum.amount ?? 0);
  const promoCost = promoPurchases.reduce((s, p) => s + Number(p.packagePrice), 0);

  const doc = createPdfDocument("landscape");
  let y = addHeader(doc, "Internal Financial Report", dateRange);

  y = addTable(doc, ["Category", "Amount", "Count"], [
    ["Total Top-ups", formatCurrency(totalTopUp), topUpTotal._count.id],
    ["Total Payouts", formatCurrency(totalPayout), payoutTotal._count.id],
    ["Net Cash Flow", formatCurrency(totalTopUp - totalPayout), ""],
    ["", "", ""],
    ["Enrollment Revenue", formatCurrency(totalEnrollment), enrollmentTotal._count.id],
    ["Instructor Earnings (Net)", formatCurrency(totalEarning), earningTotal._count.id],
    ["Platform Commission (Settled)", formatCurrency(settledCommission), platformCommissionTotal._count.id],
    ["Admin Direct Credits (Cost)", formatCurrency(totalAdminCredits), adminCreditTotal._count.id],
    ["", "", ""],
    ["Pending Payouts", formatCurrency(Number(pendingPayouts._sum.amount ?? 0)), pendingPayouts._count.id],
    ["Wallet Liabilities", formatCurrency(Number(walletBalance._sum.balance ?? 0)), ""],
    ["Promo Code Cost", formatCurrency(promoCost), promoPurchases.length],
  ], y);

  y += 12;
  const monthlyRevenue = await db.walletLedgerEntry.groupBy({
    by: ["type"],
    where: { type: { in: ["TOP_UP", "ENROLLMENT_PURCHASE", "PAYOUT", "INSTRUCTOR_EARNING", "PLATFORM_COMMISSION", "ADMIN_ADJUSTMENT"] } },
    _sum: { amount: true },
    _count: { id: true },
  });

  y = addBarChart(
    doc,
    monthlyRevenue.map((m) => ({
      label: m.type.replace("_", " ").slice(0, 8),
      value: Math.abs(Number(m._sum.amount ?? 0)),
    })),
    y,
    { title: "Revenue Breakdown by Type", maxWidth: 200 }
  );

  addFooter(doc, 1);

  const pdfBase64 = doc.output("datauristring").split(",")[1];
  return { pdf: pdfBase64, filename: `financial-report-${Date.now()}.pdf` };
}

// ─── Community & Moderation Report ───────────────────────

export async function generateCommunityReport(dateRange?: {
  start: string;
  end: string;
}): Promise<{ pdf: string; filename: string }> {
  await requireSuperAdminSession();

  const dateFilter = dateRange
    ? {
        createdAt: {
          gte: new Date(dateRange.start),
          lte: new Date(dateRange.end + "T23:59:59.999Z"),
        },
      }
    : {};

  const [totalChannels, totalMessages, pinnedMessages, coursesWithDiscussions, topContributors, messagesByCourse] =
    await Promise.all([
      db.discussionChannel.count(),
      db.discussionMessage.count({ where: dateRange ? dateFilter : {} }),
      db.discussionMessage.count({ where: { isPinned: true } }),
      db.discussionChannel.groupBy({
        by: ["courseId"],
        _count: { id: true },
      }),
      db.discussionMessage.groupBy({
        by: ["authorId"],
        where: dateRange ? dateFilter : {},
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 10,
      }),
      db.discussionMessage.groupBy({
        by: ["channelId"],
        where: dateRange ? dateFilter : {},
        _count: { id: true },
        orderBy: { _count: { id: "desc" } },
        take: 10,
      }),
    ]);

  const authorIds = topContributors.map((c) => c.authorId);
  const channelIds = messagesByCourse.map((m) => m.channelId);

  const [authors, channels] = await Promise.all([
    db.user.findMany({
      where: { id: { in: authorIds } },
      select: { id: true, name: true },
    }),
    db.discussionChannel.findMany({
      where: { id: { in: channelIds } },
      include: { course: { select: { title: true } } },
    }),
  ]);

  const authorMap = new Map(authors.map((a) => [a.id, a.name]));
  const channelMap = new Map(channels.map((c) => [c.id, c.course.title]));

  const doc = createPdfDocument("landscape");
  let y = addHeader(doc, "Community & Moderation Report", dateRange);

  y = addTable(doc, ["Metric", "Value"], [
    ["Discussion Channels", totalChannels],
    ["Total Messages (period)", totalMessages],
    ["Pinned Messages", pinnedMessages],
    ["Courses with Discussions", coursesWithDiscussions.length],
  ], y);

  y += 12;
  y = addTable(
    doc,
    ["Contributor", "Messages"],
    topContributors.map((c) => [authorMap.get(c.authorId) ?? "Unknown", c._count.id]),
    y
  );

  y += 10;
  y = addTable(
    doc,
    ["Course", "Messages"],
    messagesByCourse.map((m) => [channelMap.get(m.channelId) ?? "Unknown", m._count.id]),
    y
  );

  y += 10;
  y = addBarChart(
    doc,
    messagesByCourse.slice(0, 8).map((m) => ({
      label: (channelMap.get(m.channelId) ?? "?").slice(0, 10),
      value: m._count.id,
    })),
    y,
    { title: "Messages per Course", maxWidth: 200 }
  );

  addFooter(doc, 1);

  const pdfBase64 = doc.output("datauristring").split(",")[1];
  return { pdf: pdfBase64, filename: `community-report-${Date.now()}.pdf` };
}
