import { db } from "@/lib/db";
import { CatalogOrderClient } from "@/components/admin/catalog-order-client";

export default async function CatalogOrderPage() {
  const [courses, diplomas] = await Promise.all([
    db.course.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        title: true,
        slug: true,
        thumbnailUrl: true,
        enrolledCount: true,
        displayOrder: true,
      },
      orderBy: [{ displayOrder: { nulls: "last", sort: "asc" } }, { enrolledCount: "desc" }],
    }),
    db.diploma.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        title: true,
        slug: true,
        coverImageUrl: true,
        displayOrder: true,
        courses: {
          select: {
            course: {
              select: { enrolledCount: true },
            },
          },
        },
      },
      orderBy: [{ displayOrder: { nulls: "last", sort: "asc" } }, { publishedAt: "desc" }],
    }),
  ]);

  const courseItems = courses.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    type: "course" as const,
    thumbnailUrl: c.thumbnailUrl,
    enrolledCount: c.enrolledCount,
    displayOrder: c.displayOrder,
  }));

  const diplomaItems = diplomas.map((d) => ({
    id: d.id,
    title: d.title,
    slug: d.slug,
    type: "diploma" as const,
    thumbnailUrl: d.coverImageUrl,
    totalEnrolled: d.courses.reduce((sum, c) => sum + c.course.enrolledCount, 0),
    displayOrder: d.displayOrder,
  }));

  return (
    <div className="min-h-screen bg-surface-alt">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <CatalogOrderClient courses={courseItems} diplomas={diplomaItems} />
      </div>
    </div>
  );
}
