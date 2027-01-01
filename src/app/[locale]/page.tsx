import type { Metadata } from "next";
import { getHomepageData } from "@/actions/homepage";
import { HomepageClient } from "@/components/homepage/homepage-client";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return staticPageMetadata("home", locale, "/");
}

export default async function HomePage() {
  let excludeCourseIds: string[] = [];
  let excludeDiplomaIds: string[] = [];

  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (session?.user?.id) {
      const enrollments = await db.enrollment.findMany({
        where: { userId: session.user.id, status: "ACTIVE" },
        select: { courseId: true, diplomaId: true },
      });
      excludeCourseIds = enrollments.map((e) => e.courseId).filter(Boolean) as string[];
      excludeDiplomaIds = enrollments.map((e) => e.diplomaId).filter(Boolean) as string[];
    }
  } catch {
    // Not logged in or session error — show all courses
  }

  const data = await getHomepageData(excludeCourseIds, excludeDiplomaIds);

  return (
    <div className="min-h-screen">
      <HomepageClient sections={data.sections} data={data} />
    </div>
  );
}
