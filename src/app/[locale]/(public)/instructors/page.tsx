import Link from "next/link";
import { Star, BookOpen, Users, ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import { staticPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return staticPageMetadata("instructors", locale, "/instructors");
}

export default async function InstructorsPage() {
  const t = await getTranslations("instructorsPage");
  const instructors = await db.user.findMany({
    where: {
      roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } },
      instructorProfile: { isNot: null },
    },
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      instructorProfile: {
        select: {
          bio: true,
          domains: true,
        },
      },
      coursesCreated: {
        where: { status: "PUBLISHED" },
        select: { id: true },
      },
    },
    take: 50,
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="min-h-screen bg-surface-alt">
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-6xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg max-w-2xl mx-auto">{t("subtitle")}</p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-12">
        {instructors.length === 0 ? (
          <div className="text-center py-16">
            <h2 className="text-xl font-semibold text-text mb-2">{t("emptyTitle")}</h2>
            <p className="text-text-muted">{t("emptyDesc")}</p>
            <Link
              href="/for-instructors"
              className="inline-flex items-center gap-1 mt-4 text-primary hover:text-primary/80 font-medium"
            >
              {t("becomeInstructor")} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {instructors.map((inst) => (
              <Link
                key={inst.id}
                href={`/instructors/${inst.id}`}
                className="group bg-surface border border-border rounded-xl p-6 hover:shadow-lg transition-all"
              >
                <div className="flex flex-col items-center text-center mb-4">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden mb-3">
                    {inst.avatarUrl ? (
                      <img
                        src={inst.avatarUrl}
                        alt={inst.name ?? ""}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-bold text-primary">
                        {inst.name?.charAt(0) ?? "?"}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-text group-hover:text-primary transition-colors">
                    {inst.name}
                  </h3>
                  {inst.instructorProfile?.bio && (
                    <p className="text-xs text-text-muted mt-1 line-clamp-2">
                      {inst.instructorProfile.bio}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-center gap-4 text-xs text-text-muted pt-4 border-t border-border">
                  <div className="flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    {inst.coursesCreated.length} {inst.coursesCreated.length === 1 ? t("course") : t("courses")}
                  </div>
                  {inst.instructorProfile?.domains && inst.instructorProfile.domains.length > 0 && (
                    <div className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" />
                      {inst.instructorProfile.domains[0]}
                    </div>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
