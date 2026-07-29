import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getInstructorProfile } from "@/actions/profile";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { ProfileActions } from "@/components/profile/profile-actions";
import { ProfileRenderer } from "@/components/instructor/profile-renderer";
import {
  DEFAULT_SECTIONS,
  DEFAULT_PROFILE_THEME,
  type ProfileSection,
  type ProfileTheme,
} from "@/lib/validations/profile-layout";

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

export default async function InstructorProfilePage(props: InstructorPageProps) {
  const { id } = await props.params;
  const data = await getInstructorProfile(id);

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const layoutConfig = data.themeConfig as { sections?: ProfileSection[]; theme?: ProfileTheme } | null;
  const sections = layoutConfig?.sections ?? DEFAULT_SECTIONS;
  const theme = layoutConfig?.theme ?? DEFAULT_PROFILE_THEME;

  return (
    <>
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

      <ProfileRenderer
        user={data.user}
        profile={data.profile}
        stats={data.stats}
        courses={data.courses}
        sections={sections}
        theme={theme}
      />

      {/* Profile actions (owner only) */}
      {session?.user?.id === data.user.id && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <ProfileActions
            ownerId={data.user.id}
            profileUrl={`/instructors/${data.user.id}`}
            profileType="instructor"
          />
        </div>
      )}
    </>
  );
}
