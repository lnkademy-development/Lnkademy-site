import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Building2, Star, Users, GraduationCap, ExternalLink, ChevronRight, BookOpen } from "lucide-react";
import { getOrganizationBySlug, getActiveOrganizations } from "@/actions/organizations";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface OrgPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const orgs = await getActiveOrganizations();
  return orgs.map((org) => ({ slug: org.slug }));
}

export async function generateMetadata(props: OrgPageProps): Promise<Metadata> {
  const { slug } = await props.params;
  const org = await getOrganizationBySlug(slug);
  if (!org) return { title: "Organization Not Found" };
  return {
    title: `${org.name} | LNKADEMY`,
    description: org.description?.slice(0, 160) ?? `${org.name} — Partner organization on LNKADEMY`,
    openGraph: {
      title: org.name,
      description: org.description?.slice(0, 200) ?? `${org.name} on LNKADEMY`,
      images: org.logoUrl ? [{ url: org.logoUrl }] : [],
      url: `${BASE_URL}/organizations/${org.slug}`,
      siteName: "LNKADEMY",
    },
    alternates: { canonical: `${BASE_URL}/organizations/${org.slug}` },
  };
}

export default async function OrganizationDetailPage(props: OrgPageProps) {
  const { slug } = await props.params;
  const t = await getTranslations("organizationsPage");
  const org = await getOrganizationBySlug(slug);
  if (!org) notFound();

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <nav className="flex items-center gap-2 mb-6 text-sm text-white/60">
            <Link href="/" className="hover:text-white transition-colors">{t("home")}</Link>
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            <Link href="/organizations" className="hover:text-white transition-colors">{t("title")}</Link>
            <ChevronRight className="w-4 h-4 rtl:rotate-180" />
            <span className="text-white/80">{org.name}</span>
          </nav>
          <div className="flex items-center gap-6">
            {org.logoUrl ? (
              <img src={org.logoUrl} alt={org.name} className="w-20 h-20 rounded-2xl object-cover border-2 border-white/20" />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-white/10 flex items-center justify-center">
                <Building2 className="w-10 h-10 text-white/60" />
              </div>
            )}
            <div>
              <h1 className="text-3xl font-bold">{org.name}</h1>
              {org.websiteUrl && (
                <a href={org.websiteUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-white/70 hover:text-white transition-colors mt-1">
                  <ExternalLink className="w-3 h-3" />{org.websiteUrl}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Stats Bar */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-surface rounded-xl border border-border p-4 text-center">
            <BookOpen className="w-5 h-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold text-text">{org.totalCourses}</p>
            <p className="text-xs text-text-muted">{t("courses")}</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 text-center">
            <GraduationCap className="w-5 h-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold text-text">{org.instructorCount}</p>
            <p className="text-xs text-text-muted">{t("instructors")}</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 text-center">
            <Users className="w-5 h-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold text-text">{org.totalStudents}</p>
            <p className="text-xs text-text-muted">{t("students")}</p>
          </div>
        </div>

        {/* Description */}
        {org.description && (
          <div className="bg-surface rounded-xl border border-border p-6 mb-8">
            <p className="text-text leading-relaxed">{org.description}</p>
          </div>
        )}

        {/* Instructors */}
        <h2 className="text-2xl font-bold text-text mb-6">{t("instructors")} ({org.instructors.length})</h2>
        {org.instructors.length === 0 ? (
          <div className="text-center py-12 bg-surface rounded-xl border border-border">
            <GraduationCap className="w-12 h-12 text-text-muted mx-auto mb-3" />
            <p className="text-text-muted">{t("noInstructors")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {org.instructors.map((inst) => (
              <Link
                key={inst.user.id}
                href={`/instructors/${inst.user.id}`}
                className="group bg-surface rounded-xl border border-border p-5 hover:border-primary/50 hover:shadow-lg transition-all duration-200"
              >
                <div className="flex items-center gap-4 mb-4">
                  {inst.user.avatarUrl ? (
                    <img src={inst.user.avatarUrl} alt={inst.user.name} className="w-14 h-14 rounded-full object-cover border-2 border-border group-hover:border-primary transition-colors" />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-lg font-bold text-primary border-2 border-border group-hover:border-primary transition-colors">
                      {inst.user.name?.charAt(0) ?? "?"}
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold text-text group-hover:text-primary transition-colors">{inst.user.name}</h3>
                    {inst.verified && (
                      <span className="inline-flex items-center gap-1 text-xs text-primary"><GraduationCap className="w-3 h-3" />{t("verified")}</span>
                    )}
                  </div>
                </div>
                {inst.bio && <p className="text-sm text-text-muted line-clamp-2 mb-3">{inst.bio}</p>}
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  {inst.averageRating > 0 && (
                    <span className="flex items-center gap-1"><Star className="w-3 h-3 fill-secondary text-secondary" />{inst.averageRating.toFixed(1)}</span>
                  )}
                  <span className="flex items-center gap-1"><GraduationCap className="w-3 h-3" />{inst.publishedCourses} {t("courses")}</span>
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" />{inst.totalStudents} {t("students")}</span>
                </div>
                {inst.domains.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {inst.domains.slice(0, 4).map((d) => (
                      <span key={d} className="px-2 py-0.5 text-[11px] bg-surface-muted text-text-muted rounded">{d}</span>
                    ))}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
