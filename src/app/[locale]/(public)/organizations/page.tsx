import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Building2, BookOpen, Users, GraduationCap } from "lucide-react";
import { getActiveOrganizations } from "@/actions/organizations";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("organizationsPage");
  return {
    title: `${t("title")} | LNKADEMY`,
    description: t("metaDescription"),
    openGraph: {
      title: t("title"),
      description: t("metaDescription"),
      url: `${BASE_URL}/organizations`,
      siteName: "LNKADEMY",
    },
    alternates: { canonical: `${BASE_URL}/organizations` },
  };
}

export default async function OrganizationsPage() {
  const t = await getTranslations("organizationsPage");
  const organizations = await getActiveOrganizations();

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <Building2 className="w-16 h-16 mx-auto mb-4 text-white/80" />
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-lg text-white/80 max-w-2xl mx-auto">{t("subtitle")}</p>
        </div>
      </section>

      {/* Organizations Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {organizations.length === 0 ? (
          <div className="text-center py-20">
            <Building2 className="w-16 h-16 text-text-muted mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-text mb-2">{t("emptyTitle")}</h2>
            <p className="text-text-muted">{t("emptyDescription")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {organizations.map((org) => (
              <Link
                key={org.id}
                href={`/organizations/${org.slug}`}
                className="group bg-surface rounded-xl border border-border p-6 hover:border-primary/50 hover:shadow-lg transition-all duration-200"
              >
                <div className="flex items-start gap-4 mb-4">
                  {org.logoUrl ? (
                    <img src={org.logoUrl} alt={org.name} className="w-16 h-16 rounded-xl object-cover border border-border" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
                      <Building2 className="w-8 h-8 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-text group-hover:text-primary transition-colors truncate">{org.name}</h3>
                    <p className="text-sm text-text-muted">{org.instructorCount} {org.instructorCount === 1 ? t("instructor") : t("instructors")}</p>
                  </div>
                </div>
                {org.description && (
                  <p className="text-sm text-text-muted line-clamp-3 mb-3">{org.description}</p>
                )}
                {/* Stats */}
                <div className="flex items-center gap-4 pt-3 border-t border-border">
                  <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{org.totalCourses} {t("courses")}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <Users className="w-3.5 h-3.5" />
                    <span>{org.totalStudents} {t("students")}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-text-muted">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{org.instructorCount} {t("instructors")}</span>
                  </div>
                </div>
                {org.websiteUrl && (
                  <div className="text-xs text-primary group-hover:underline truncate mt-3">{org.websiteUrl}</div>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
