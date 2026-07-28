import { notFound } from "next/navigation";
import Link from "next/link";
import { Star, Users, BookOpen, Clock, BadgeCheck, ExternalLink, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { getInstructorProfile } from "@/actions/profile";
import { formatPrice } from "@/lib/format";
import { CourseCard } from "@/components/courses/course-card";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { ProfileActions } from "@/components/profile/profile-actions";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface InstructorPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(props: InstructorPageProps): Promise<Metadata> {
  const { id } = await props.params;
  const data = await getInstructorProfile(id);

  if (!data) {
    return { title: "Instructor Not Found" };
  }

  const domainsStr = data.profile.domains.length > 0
    ? ` — ${data.profile.domains.join(", ")}`
    : "";

  return {
    title: `${data.user.name} — Instructor | LNKADEMY`,
    description: data.profile.bio?.slice(0, 160) ?? `${data.user.name} is an instructor on LNKADEMY${domainsStr}. ${data.stats.publishedCourses} published courses, ${data.stats.totalStudents.toLocaleString()} students.`,
    openGraph: {
      title: `${data.user.name} — LNKADEMY Instructor`,
      description: data.profile.bio?.slice(0, 200) ?? `${data.user.name} on LNKADEMY`,
      type: "profile",
      url: `${BASE_URL}/instructors/${data.user.id}`,
      siteName: "LNKADEMY",
    },
    twitter: {
      card: "summary",
      title: `${data.user.name} — LNKADEMY Instructor`,
      description: data.profile.bio?.slice(0, 200) ?? `${data.user.name} on LNKADEMY`,
    },
    alternates: {
      canonical: `${BASE_URL}/instructors/${data.user.id}`,
    },
  };
}

function SocialIcon({ platform }: { platform: string }) {
  const icons: Record<string, string> = {
    twitter: "X",
    linkedin: "in",
    youtube: "YT",
    github: "GH",
    website: "WWW",
  };
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-surface-muted text-xs font-bold text-text-muted">
      {icons[platform] ?? platform.charAt(0).toUpperCase()}
    </span>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: typeof Users; label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center p-4 bg-surface rounded-xl border border-border">
      <Icon className="w-5 h-5 text-primary mb-2" />
      <div className="text-2xl font-bold text-text">{value}</div>
      <div className="text-xs text-text-muted mt-1">{label}</div>
    </div>
  );
}

function LevelBadge({ level }: { level: string }) {
  const colors: Record<string, string> = {
    BEGINNER: "bg-success/15 text-success",
    INTERMEDIATE: "bg-secondary/15 text-secondary",
    ADVANCED: "bg-hot/15 text-hot",
  };
  return (
    <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${colors[level] ?? "bg-surface-muted text-text-muted"}`}>
      {level}
    </span>
  );
}

export default async function InstructorProfilePage(props: InstructorPageProps) {
  const { id } = await props.params;
  const data = await getInstructorProfile(id);

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* JSON-LD Person Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Person",
            name: data.user.name,
            url: `${BASE_URL}/instructors/${data.user.id}`,
            jobTitle: "Instructor",
            description: data.profile.bio,
            knowsAbout: data.profile.domains,
            sameAs: Object.values(data.profile.socialLinks).filter(Boolean),
            memberOf: {
              "@type": "Organization",
              name: "LNKADEMY",
              url: BASE_URL,
            },
            aggregateRating: data.stats.averageRating > 0 ? {
              "@type": "AggregateRating",
              ratingValue: data.stats.averageRating,
              bestRating: 5,
              worstRating: 1,
            } : undefined,
          }),
        }}
      />

      {/* Hero */}
      <div className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold text-white shrink-0">
              {data.user.avatarUrl ? (
                <img
                  src={data.user.avatarUrl}
                  alt={data.user.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                data.user.name.charAt(0)
              )}
            </div>

            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl md:text-3xl font-bold">{data.user.name}</h1>
                {data.profile.verified && (
                  <BadgeCheck className="w-6 h-6 text-accent" />
                )}
              </div>
              <p className="text-white/70 text-sm mb-3">@{data.user.username}</p>

              {/* Domains */}
              {data.profile.domains.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {data.profile.domains.map((domain) => (
                    <span
                      key={domain}
                      className="px-3 py-1 text-xs font-medium rounded-full bg-white/15 text-white/90"
                    >
                      {domain}
                    </span>
                  ))}
                </div>
              )}

              {/* Social links */}
              {Object.keys(data.profile.socialLinks).length > 0 && (
                <div className="flex items-center gap-2">
                  {Object.entries(data.profile.socialLinks).map(([platform, url]) => (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:opacity-80 transition-opacity"
                      title={platform}
                    >
                      <SocialIcon platform={platform} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Profile actions */}
          <div className="mt-4">
            <ProfileActions
              ownerId={data.user.id}
              profileUrl={`/instructors/${data.user.id}`}
              profileType="instructor"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard icon={Users} label="Total Students" value={data.stats.totalStudents.toLocaleString()} />
          <StatCard icon={BookOpen} label="Published Courses" value={data.stats.publishedCourses} />
          <StatCard icon={Star} label="Average Rating" value={data.stats.averageRating > 0 ? data.stats.averageRating.toFixed(1) : "N/A"} />
          <StatCard icon={Clock} label="Years Active" value={data.stats.yearsActive} />
        </div>

        {/* Bio */}
        <section className="bg-surface rounded-xl border border-border p-6 mb-8">
          <h2 className="text-xl font-bold text-text mb-4">About</h2>
          <p className="text-text-muted leading-relaxed whitespace-pre-line">{data.profile.bio}</p>
          {data.profile.experience && (
            <div className="mt-4 pt-4 border-t border-border">
              <h3 className="text-sm font-semibold text-text mb-2">Experience</h3>
              <p className="text-text-muted text-sm leading-relaxed whitespace-pre-line">{data.profile.experience}</p>
            </div>
          )}
        </section>

        {/* Courses */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-text">
              Published Courses
              <span className="text-sm font-normal text-text-muted ml-2">
                ({data.courses.length})
              </span>
            </h2>
          </div>

          {data.courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {data.courses.map((course) => (
                <CourseCard
                  key={course.id}
                  course={{
                    ...course,
                    price: course.price != null ? Number(course.price) : null,
                    instructor: { id: data.user.id, name: data.user.name, username: data.user.username },
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="bg-surface rounded-xl border border-border p-12 text-center">
              <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-4" />
              <p className="text-text-muted">No published courses yet.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
