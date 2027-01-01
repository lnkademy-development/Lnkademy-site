import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getInstructorProfile } from "@/actions/profile";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { ProfileActions } from "@/components/profile/profile-actions";
import { ProfileRenderer } from "@/components/instructor/profile-renderer";
import {
  DEFAULT_SECTIONS,
  DEFAULT_PROFILE_THEME,
  DEFAULT_NAVBAR,
  type ProfileSection,
  type ProfileTheme,
  type ProfileNavbar,
} from "@/lib/validations/profile-layout";
import { getCspNonce } from "@/lib/csp";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface InstructorPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(props: InstructorPageProps): Promise<Metadata> {
  const { id } = await props.params;
  const data = await getInstructorProfile(id);
  const t = await getTranslations("instructorsPage");

  if (!data) {
    return { title: `${t("title")} — Not Found` };
  }

  const domainsStr = data.profile.domains.length > 0
    ? ` — ${data.profile.domains.join(", ")}`
    : "";

  const siteName = "LNKADEMY";

  return {
    title: `${data.user.name} — ${t("pageInstructor")} | ${siteName}`,
    description: data.profile.bio?.slice(0, 160) ?? `${data.user.name} ${t("metaDesc")}${domainsStr}. ${data.stats.publishedCourses} ${t("publishedCourses")}, ${data.stats.totalStudents.toLocaleString()} students.`,
    openGraph: {
      title: `${data.user.name} — ${siteName} ${t("pageInstructor")}`,
      description: data.profile.bio?.slice(0, 200) ?? `${data.user.name} ${t("onPlatform")}`,
      type: "profile",
      url: `${BASE_URL}/instructors/${data.user.id}`,
      siteName,
    },
    twitter: {
      card: "summary",
      title: `${data.user.name} — ${siteName} ${t("pageInstructor")}`,
      description: data.profile.bio?.slice(0, 200) ?? `${data.user.name} ${t("onPlatform")}`,
    },
    alternates: {
      canonical: `${BASE_URL}/instructors/${data.user.id}`,
    },
  };
}

export default async function InstructorProfilePage(props: InstructorPageProps) {
  const nonce = await getCspNonce();
  const { id } = await props.params;
  const data = await getInstructorProfile(id);
  const t = await getTranslations("instructorsPage");

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const layoutConfig = data.themeConfig as {
    sections?: ProfileSection[];
    theme?: Partial<ProfileTheme>;
    navbar?: Partial<ProfileNavbar>;
  } | null;
  const sections = layoutConfig?.sections ?? DEFAULT_SECTIONS;
  const theme = (layoutConfig?.theme ? { ...DEFAULT_PROFILE_THEME, ...layoutConfig.theme } : DEFAULT_PROFILE_THEME) as ProfileTheme;
  const navbar =
    layoutConfig?.navbar
      ? {
          ...DEFAULT_NAVBAR,
          ...layoutConfig.navbar,
          items: Array.isArray(layoutConfig.navbar.items) ? layoutConfig.navbar.items : [],
        }
      : DEFAULT_NAVBAR;

  return (
    <>
      <script
        nonce={nonce}
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Person",
            name: data.user.name,
            url: `${BASE_URL}/instructors/${data.user.id}`,
            jobTitle: t("pageInstructor"),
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
        badgeStanding={data.badgeStanding}
        courses={data.courses}
        sections={sections}
        theme={theme}
        navbar={navbar}
      />

      {/* Profile actions (owner only) */}
      {session?.user?.id === data.user.id && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <ProfileActions
            isOwner={session?.user?.id === data.user.id}
            profileUrl={`/instructors/${data.user.id}`}
            profileType="instructor"
          />
        </div>
      )}
    </>
  );
}
