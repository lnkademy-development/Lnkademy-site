import Link from "next/link";
import {
  Star,
  Users,
  BookOpen,
  Clock,
  BadgeCheck,
  ExternalLink,
  Quote,
  HelpCircle,
  GraduationCap,
  Award,
  Briefcase,
  BarChart2,
  Presentation,
  Sparkles,
  Megaphone,
  FileText,
  Film,
} from "lucide-react";
import { CourseCard } from "@/components/courses/course-card";
import { CustomHtmlSandbox } from "@/components/instructor/custom-html-sandbox";
import type { ProfileSection, ProfileTheme, ProfileNavbar } from "@/lib/validations/profile-layout";
import { sanitizeCtaUrl } from "@/lib/validations/profile-layout";
import {
  sanitizeCustomHtml,
  sanitizeCss,
  CUSTOM_HTML_DEFAULT_HEIGHT,
} from "@/lib/sanitize/custom-html";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
const SITE_ORIGIN = (() => {
  try {
    return new URL(BASE_URL).origin;
  } catch {
    return "";
  }
})();

// Theme-driven card surfaces (translucent so they adapt to light or dark
// profile backgrounds picked in the customize editor).
const CARD_BG =
  "bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] rounded-xl p-6";
const INNER_BG =
  "bg-[color:color-mix(in_srgb,var(--pc-bg)_70%,white)] border border-[color:color-mix(in_srgb,var(--pc-text)_10%,transparent)] rounded-lg";
const MUTED = "text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]";

const TIER_TITLES: Record<string, string> = {
  risingInstructor: "Rising Instructor",
  establishedInstructor: "Established Instructor",
  expertInstructor: "Expert Instructor",
  masterInstructor: "Master Instructor",
};

interface ProfileRendererProps {
  user: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    createdAt: Date;
  };
  profile: {
    bio: string;
    experience: string | null;
    domains: string[];
    socialLinks: Record<string, string>;
    verified: boolean;
    organization: { id: string; name: string; slug: string; logoUrl: string | null } | null;
  };
  stats: {
    totalStudents: number;
    publishedCourses: number;
    averageRating: number;
    yearsActive: number;
  };
  badgeStanding: {
    points: number;
    maxAchievablePoints: number;
    titleKey: string | null;
    badges: {
      id: string;
      key: string;
      title: string;
      description: string;
      icon: string;
      points: number;
      earned: boolean;
      awardedAt: Date | null;
    }[];
  };
  courses: {
    id: string;
    title: string;
    slug: string;
    description: string;
    price: number | null;
    level: string;
    language: string;
    thumbnailUrl: string | null;
    enrolledCount: number;
    averageRating: number;
    publishedAt: Date | null;
    category: { id: string; name: string; slug: string };
  }[];
  sections: ProfileSection[];
  theme: ProfileTheme;
  navbar: ProfileNavbar;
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
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 text-xs font-bold text-white">
      {icons[platform] ?? platform.charAt(0).toUpperCase()}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="flex flex-col items-center p-4 bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)]">
      <Icon className="w-5 h-5 mb-2" style={{ color }} />
      <div className="text-2xl font-bold text-[color:var(--pc-text)]">{value}</div>
      <div className="text-xs text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-1">{label}</div>
    </div>
  );
}

function heroBackgroundStyle(
  theme: ProfileTheme,
  background: string | undefined,
): React.CSSProperties {
  const bg = background ?? "inherit";
  if (bg === "inherit") {
    if (theme.bannerStyle === "gradient") {
      return { background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.accentColor})` };
    }
    if (theme.bannerStyle === "image" && theme.bannerImageUrl) {
      return {
        backgroundImage: `url(${theme.bannerImageUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      };
    }
    return { backgroundColor: theme.primaryColor };
  }
  if (bg === "gradient") {
    return { background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.accentColor})` };
  }
  if (bg === "solid") {
    return { backgroundColor: theme.primaryColor };
  }
  if (bg === "image" && theme.bannerImageUrl) {
    return {
      backgroundImage: `url(${theme.bannerImageUrl})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  if (bg === "dots") {
    return {
      backgroundColor: theme.primaryColor,
      backgroundImage: `radial-gradient(circle at 2px 2px, rgba(255,255,255,0.16) 1.5px, transparent 1.5px)`,
      backgroundSize: "22px 22px",
    };
  }
  if (bg === "grid") {
    return {
      backgroundColor: theme.primaryColor,
      backgroundImage: `linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)`,
      backgroundSize: "34px 34px",
    };
  }
  if (bg === "waves") {
    return {
      background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.accentColor})`,
      backgroundImage: `radial-gradient(ellipse at 18% 55%, rgba(255,255,255,0.14) 0%, transparent 55%), radial-gradient(ellipse at 85% 15%, rgba(255,255,255,0.10) 0%, transparent 50%)`,
    };
  }
  return { backgroundColor: theme.primaryColor };
}

function HeroSection({
  user,
  profile,
  badgeStanding,
  theme,
  courses,
  section,
}: {
  user: ProfileRendererProps["user"];
  profile: ProfileRendererProps["profile"];
  badgeStanding: ProfileRendererProps["badgeStanding"];
  theme: ProfileTheme;
  courses: ProfileRendererProps["courses"];
  section: ProfileSection;
}) {
  const data =
    section.data && "headline" in section.data
      ? (section.data as { type: "hero"; headline?: string; tagline?: string; ctaLabel?: string; ctaTarget?: "top_course" | "custom" | "none"; ctaUrl?: string; background?: string; layout?: string })
      : null;

  const background = data?.background ?? "inherit";
  const layout = data?.layout ?? "default";
  const headline = data?.headline?.trim() || user.name;
  const tagline = data?.tagline?.trim() || `@${user.username}`;

  const topCourse =
    courses.length > 0
      ? courses.reduce((best, c) => (c.enrolledCount > best.enrolledCount ? c : best))
      : null;

  const ctaTarget = data?.ctaTarget ?? "none";
  let ctaHref: string | null = null;
  let ctaDefaultLabel = "Explore My Courses";
  if (ctaTarget === "top_course" && topCourse) {
    ctaHref = `/courses/${topCourse.slug}`;
  } else if (ctaTarget === "custom") {
    ctaHref = sanitizeCtaUrl(data?.ctaUrl);
    ctaDefaultLabel = "Get in Touch";
  }
  const ctaLabel = ctaHref ? data?.ctaLabel?.trim() || ctaDefaultLabel : null;

  const bgStyle = heroBackgroundStyle(theme, background);

  const avatar = (
    <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold text-white shrink-0 overflow-hidden border-2 border-white/30">
      {theme.logoUrl ? (
        <img src={theme.logoUrl} alt={user.name} className="w-full h-full object-cover" />
      ) : user.avatarUrl ? (
        <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
      ) : (
        user.name.charAt(0)
      )}
    </div>
  );

  const identity = (
    <div className="flex items-center gap-2 mb-1 flex-wrap justify-center sm:justify-start">
      <h1 className="text-2xl md:text-3xl font-bold">{headline}</h1>
      {profile.verified && <BadgeCheck className="w-6 h-6 text-white shrink-0" />}
      {badgeStanding.titleKey && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-white/20 text-white">
          <Award className="w-3.5 h-3.5" />
          {TIER_TITLES[badgeStanding.titleKey] ?? badgeStanding.titleKey}
        </span>
      )}
      {profile.organization && (
        <a
          href={`/organizations/${profile.organization.slug}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-white/20 text-white hover:bg-white/30 transition-colors"
        >
          {profile.organization.logoUrl ? (
            <img src={profile.organization.logoUrl} alt="" className="w-4 h-4 rounded object-cover" />
          ) : null}
          {profile.organization.name}
        </a>
      )}
    </div>
  );

  const taglineEl = <p className="text-white/70 text-sm mb-3 text-center sm:text-left">{tagline}</p>;

  const domainsEl =
    profile.domains.length > 0 ? (
      <div className="flex flex-wrap gap-2 mb-4 justify-center sm:justify-start">
        {profile.domains.map((domain) => (
          <span
            key={domain}
            className="px-3 py-1 text-xs font-medium rounded-full bg-white/15 text-white/90"
          >
            {domain}
          </span>
        ))}
      </div>
    ) : null;

  const socialEl =
    Object.keys(profile.socialLinks).length > 0 ? (
      <div className="flex items-center gap-2 justify-center sm:justify-start">
        {Object.entries(profile.socialLinks).map(([platform, url]) => (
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
    ) : null;

  const ctaEl =
    ctaHref && ctaLabel ? (
      <a
        href={ctaHref}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[color:var(--pc-text)] font-semibold text-sm shadow-lg hover:bg-white/90 transition-colors mt-4"
      >
        {ctaLabel}
        <ExternalLink className="w-4 h-4" />
      </a>
    ) : null;

  const contentStack = (
    <div className="flex-1">
      {identity}
      {taglineEl}
      {domainsEl}
      {socialEl}
      {ctaEl}
    </div>
  );

  let inner: React.ReactNode;
  if (layout === "centered") {
    inner = (
      <div className="flex flex-col items-center text-center max-w-3xl mx-auto">
        {avatar}
        <div className="mt-4">
          <div className="flex items-center gap-2 mb-1 flex-wrap justify-center">
            <h1 className="text-2xl md:text-3xl font-bold">{headline}</h1>
            {profile.verified && <BadgeCheck className="w-6 h-6 text-white" />}
            {badgeStanding.titleKey && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-full bg-white/20 text-white">
                <Award className="w-3.5 h-3.5" />
                {TIER_TITLES[badgeStanding.titleKey] ?? badgeStanding.titleKey}
              </span>
            )}
          </div>
          <p className="text-white/70 text-sm mb-3">{tagline}</p>
          {domainsEl}
          {socialEl}
          {ctaEl}
        </div>
      </div>
    );
  } else if (layout === "split") {
    inner = (
      <div className="flex flex-col md:flex-row items-center md:items-center gap-8">
        <div className="flex-1 min-w-0">
          {identity}
          {taglineEl}
          {domainsEl}
          {socialEl}
          {ctaEl}
        </div>
        <div className="shrink-0">
          <div className="w-36 h-36 md:w-44 md:h-44 rounded-full bg-white/20 flex items-center justify-center text-5xl font-bold text-white overflow-hidden border-4 border-white/30">
            {theme.logoUrl ? (
              <img src={theme.logoUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name.charAt(0)
            )}
          </div>
        </div>
      </div>
    );
  } else if (layout === "compact") {
    inner = (
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold text-white shrink-0 overflow-hidden border border-white/30">
          {theme.logoUrl ? (
            <img src={theme.logoUrl} alt={user.name} className="w-full h-full object-cover" />
          ) : user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
          ) : (
            user.name.charAt(0)
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl md:text-2xl font-bold truncate">{headline}</h1>
            {profile.verified && <BadgeCheck className="w-5 h-5 text-white shrink-0" />}
          </div>
          <p className="text-white/70 text-xs truncate">{tagline}</p>
          {profile.domains.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {profile.domains.slice(0, 4).map((domain) => (
                <span
                  key={domain}
                  className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-white/15 text-white/90"
                >
                  {domain}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="shrink-0">{ctaEl}</div>
      </div>
    );
  } else {
    inner = (
      <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
        {avatar}
        {contentStack}
      </div>
    );
  }

  return (
    <div className="text-white" style={bgStyle}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">{inner}</div>
    </div>
  );
}

function StatsSection({
  stats,
  color,
  title,
  layout = "default",
}: {
  stats: ProfileRendererProps["stats"];
  color: string;
  title: string;
  layout?: string;
}) {
  const columns =
    layout === "grid-2"
      ? "grid-cols-1 sm:grid-cols-2"
      : layout === "grid-3"
        ? "grid-cols-1 sm:grid-cols-3"
        : layout === "grid-4"
          ? "grid-cols-2 md:grid-cols-4"
          : "grid-cols-2 md:grid-cols-4";
  return (
    <section>
      {title && <h2 className="text-xl font-bold text-[color:var(--pc-text)] mb-4">{title}</h2>}
      <div className={`grid gap-4 ${columns}`}>
        <StatCard icon={Users} label="Total Students" value={stats.totalStudents.toLocaleString()} color={color} />
        <StatCard icon={BookOpen} label="Published Courses" value={stats.publishedCourses} color={color} />
        <StatCard
          icon={Star}
          label="Average Rating"
          value={stats.averageRating > 0 ? stats.averageRating.toFixed(1) : "N/A"}
          color={color}
        />
        <StatCard icon={Clock} label="Years Active" value={stats.yearsActive} color={color} />
      </div>
    </section>
  );
}

function BadgesSection({ badgeStanding, title }: { badgeStanding: ProfileRendererProps["badgeStanding"]; title: string }) {
  const earnedCount = badgeStanding.badges.filter((b) => b.earned).length;
  if (badgeStanding.badges.length === 0) return null;
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-[color:var(--pc-text)]">{title}</h2>
        <span className="px-3 py-1 text-xs font-semibold rounded-full bg-[color:color-mix(in_srgb,var(--pc-primary)_12%,transparent)] text-[color:var(--pc-primary)]">
          {badgeStanding.points} / {badgeStanding.maxAchievablePoints} points
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {badgeStanding.badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-lg border p-4 ${
              badge.earned
                ? "bg-[color:color-mix(in_srgb,var(--pc-bg)_70%,white)] border-[color:color-mix(in_srgb,var(--pc-primary)_30%,transparent)]"
                : "bg-[color:color-mix(in_srgb,var(--pc-bg)_66%,white)] border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] opacity-60"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  badge.earned ? "bg-[color:color-mix(in_srgb,var(--pc-primary)_16%,transparent)] text-[color:var(--pc-primary)]" : "bg-[color:color-mix(in_srgb,var(--pc-text)_10%,transparent)] text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]"
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-sm font-semibold ${badge.earned ? "text-[color:var(--pc-text)]" : "text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]"}`}>
                    {badge.title}
                  </h3>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[color:color-mix(in_srgb,var(--pc-secondary)_16%,transparent)] text-[color:var(--pc-secondary)]">
                    +{badge.points} pts
                  </span>
                </div>
                <p className="text-xs text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-1 line-clamp-2">{badge.description}</p>
                {badge.earned && badge.awardedAt && (
                  <p className="text-[10px] text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-1.5">
                    Earned {new Date(badge.awardedAt).toLocaleDateString()}
                  </p>
                )}
                {!badge.earned && (
                  <p className="text-[10px] text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-1.5 italic">Not yet earned</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function BioSection({ profile, title, layout = "default" }: { profile: ProfileRendererProps["profile"]; title: string; layout?: string }) {
  const centered = layout === "centered";
  const split = layout === "split";
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <h2 className={`text-xl font-bold text-[color:var(--pc-text)] mb-4 ${centered ? "text-center" : ""}`}>{title}</h2>
      {split && profile.experience ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-[color:var(--pc-text)] mb-2">About</h3>
            <p className="text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] leading-relaxed whitespace-pre-line">{profile.bio}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[color:var(--pc-text)] mb-2">Experience</h3>
            <p className="text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] text-sm leading-relaxed whitespace-pre-line">
              {profile.experience}
            </p>
          </div>
        </div>
      ) : (
        <>
          <p className={`text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] leading-relaxed whitespace-pre-line ${centered ? "text-center" : ""}`}>{profile.bio}</p>
          {profile.experience && (
            <div className="mt-4 pt-4 border-t border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)]">
              <h3 className="text-sm font-semibold text-[color:var(--pc-text)] mb-2">Experience</h3>
              <p className="text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] text-sm leading-relaxed whitespace-pre-line">
                {profile.experience}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function CoursesSection({
  courses,
  user,
  title,
}: {
  courses: ProfileRendererProps["courses"];
  user: ProfileRendererProps["user"];
  title: string;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-[color:var(--pc-text)]">
          {title}
          <span className="text-sm font-normal text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] ml-2">({courses.length})</span>
        </h2>
      </div>
      {courses.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={{
                ...course,
                price: course.price != null ? Number(course.price) : null,
                instructor: {
                  id: user.id,
                  name: user.name,
                  username: user.username,
                },
              }}
            />
          ))}
        </div>
      ) : (
        <div className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-12 text-center">
          <BookOpen className="w-12 h-12 text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mx-auto mb-4" />
          <p className="text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]">No published courses yet — check back soon!</p>
        </div>
      )}
    </section>
  );
}

function SocialSection({ profile, title }: { profile: ProfileRendererProps["profile"]; title: string }) {
  const links = Object.entries(profile.socialLinks).filter(([, url]) => url);
  if (links.length === 0) return null;
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <h2 className="text-xl font-bold text-[color:var(--pc-text)] mb-4">{title}</h2>
      <div className="flex flex-wrap gap-3">
        {links.map(([platform, url]) => (
          <a
            key={platform}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-[color:color-mix(in_srgb,var(--pc-bg)_70%,white)] rounded-lg text-sm text-[color:var(--pc-text)] hover:bg-[color:color-mix(in_srgb,var(--pc-text)_16%,transparent)] transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            {platform.charAt(0).toUpperCase() + platform.slice(1)}
          </a>
        ))}
      </div>
    </section>
  );
}

function TestimonialsSection({ data, title, layout = "default" }: { data: { items: { quote: string; author: string; role?: string }[] }; title: string; layout?: string }) {
  const columns =
    layout === "grid-3"
      ? "grid-cols-1 md:grid-cols-3"
      : layout === "grid-4"
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
        : "grid-cols-1 md:grid-cols-2";
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <h2 className="text-xl font-bold text-[color:var(--pc-text)] mb-4">{title}</h2>
      <div className={`grid gap-4 ${columns}`}>
        {data.items.map((item, i) => (
          <div key={i} className="bg-[color:color-mix(in_srgb,var(--pc-bg)_70%,white)] rounded-lg p-4 border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)]">
            <Quote className="w-5 h-5 text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mb-2" />
            <p className="text-sm text-[color:var(--pc-text)] italic mb-3">&ldquo;{item.quote}&rdquo;</p>
            <div>
              <p className="text-sm font-medium text-[color:var(--pc-text)]">{item.author}</p>
              {item.role && <p className="text-xs text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]">{item.role}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqSection({ data, title }: { data: { items: { question: string; answer: string }[] }; title: string }) {
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <h2 className="text-xl font-bold text-[color:var(--pc-text)] mb-4">{title}</h2>
      <div className="space-y-3">
        {data.items.map((item, i) => (
          <div key={i} className="border-b border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] last:border-b-0 pb-3 last:pb-0">
            <div className="flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-[color:var(--pc-text)]">{item.question}</p>
                <p className="text-sm text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)] mt-1">{item.answer}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function WhyLearnSection({ data }: { data: { heading: string; points: string[] } }) {
  return (
    <section className="bg-[color:color-mix(in_srgb,var(--pc-bg)_88%,white)] rounded-xl border border-[color:color-mix(in_srgb,var(--pc-text)_14%,transparent)] p-6">
      <h2 className="text-xl font-bold text-[color:var(--pc-text)] mb-4">{data.heading}</h2>
      <ul className="space-y-2">
        {data.points.map((point, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-[color:color-mix(in_srgb,var(--pc-text)_60%,transparent)]">
            <GraduationCap className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CustomHtmlSection({ data }: { data: { html: string; css: string; height?: number } }) {
  return (
    <section className={CARD_BG}>
      <CustomHtmlSandbox
        html={sanitizeCustomHtml(data.html)}
        css={sanitizeCss(data.css)}
        height={data.height ?? CUSTOM_HTML_DEFAULT_HEIGHT}
        origin={SITE_ORIGIN}
      />
    </section>
  );
}

function SectionHeading({ title, icon: Icon }: { title: string; icon?: typeof Star }) {
  return (
    <h2 className="text-xl font-bold mb-4 text-[color:var(--pc-text)] flex items-center gap-2">
      {Icon && <Icon className="w-5 h-5" style={{ color: "var(--pc-accent)" }} />}
      {title}
    </h2>
  );
}

function WorkshopsSection({ data, title }: { data: { items: { title: string; description?: string; link?: string }[] }; title: string }) {
  if (data.items.length === 0) return null;
  return (
    <section className={CARD_BG}>
      <SectionHeading title={title} icon={Presentation} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item, i) => (
          <div key={i} className={`${INNER_BG} p-4`}>
            <h3 className="text-sm font-semibold mb-1 text-[color:var(--pc-text)]">{item.title}</h3>
            {item.description && <p className={`text-sm leading-relaxed ${MUTED}`}>{item.description}</p>}
            {item.link && (
              <a
                href={sanitizeCtaUrl(item.link)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-3 text-sm font-medium text-[color:var(--pc-primary)] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Learn more
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function ExperienceSection({ data, title }: { data: { items: { title: string; organization?: string; period?: string; description?: string }[] }; title: string }) {
  if (data.items.length === 0) return null;
  return (
    <section className={CARD_BG}>
      <SectionHeading title={title} icon={Briefcase} />
      <div className="space-y-5">
        {data.items.map((item, i) => (
          <div key={i} className="flex gap-3">
            <div className="mt-1.5 w-2 h-2 shrink-0 rounded-full" style={{ backgroundColor: "var(--pc-secondary)" }} />
            <div>
              <p className="text-sm font-semibold text-[color:var(--pc-text)]">{item.title}</p>
              <p className={`text-xs ${MUTED}`}>
                {[item.organization, item.period].filter(Boolean).join(" · ")}
              </p>
              {item.description && <p className={`text-sm leading-relaxed mt-1 ${MUTED}`}>{item.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function EducationSection({ data, title }: { data: { items: { degree: string; school?: string; period?: string; description?: string }[] }; title: string }) {
  if (data.items.length === 0) return null;
  return (
    <section className={CARD_BG}>
      <SectionHeading title={title} icon={GraduationCap} />
      <div className="space-y-5">
        {data.items.map((item, i) => (
          <div key={i} className="flex gap-3">
            <div className="mt-1.5 w-2 h-2 shrink-0 rounded-full" style={{ backgroundColor: "var(--pc-accent)" }} />
            <div>
              <p className="text-sm font-semibold text-[color:var(--pc-text)]">{item.degree}</p>
              <p className={`text-xs ${MUTED}`}>
                {[item.school, item.period].filter(Boolean).join(" · ")}
              </p>
              {item.description && <p className={`text-sm leading-relaxed mt-1 ${MUTED}`}>{item.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SkillsSection({ data, title }: { data: { items: { name: string; level: number }[] }; title: string }) {
  if (data.items.length === 0) return null;
  return (
    <section className={CARD_BG}>
      <SectionHeading title={title} icon={BarChart2} />
      <div className="grid gap-4 sm:grid-cols-2">
        {data.items.map((item, i) => (
          <div key={i}>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-[color:var(--pc-text)]">{item.name}</span>
              <span className={`text-xs ${MUTED}`}>{Math.max(0, Math.min(100, item.level))}%</span>
            </div>
            <div className={`h-2 rounded-full overflow-hidden ${INNER_BG}`} style={{ backgroundColor: "color-mix(in srgb, var(--pc-text) 10%, transparent)" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${Math.max(0, Math.min(100, item.level))}%`, backgroundColor: "var(--pc-secondary)" }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FeaturedSection({ data, title }: { data: { items: { title: string; description?: string; url?: string }[] }; title: string }) {
  if (data.items.length === 0) return null;
  return (
    <section className={CARD_BG}>
      <SectionHeading title={title} icon={Sparkles} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item, i) => (
          <a key={i} href={sanitizeCtaUrl(item.url)} target="_blank" rel="noopener noreferrer" className={`${INNER_BG} p-4 block transition-transform hover:-translate-y-0.5`}>
            <h3 className="text-sm font-semibold mb-1 text-[color:var(--pc-primary)]">{item.title}</h3>
            {item.description && <p className={`text-sm leading-relaxed ${MUTED}`}>{item.description}</p>}
          </a>
        ))}
      </div>
    </section>
  );
}

function CtaSection({ data }: { data: { heading?: string; text?: string; label?: string; url?: string } }) {
  const heading = data.heading?.trim();
  if (!heading && !data.text?.trim()) return null;
  const href =
    data.url?.trim() && /^(https?:\/\/|mailto:|tel:)/i.test(data.url.trim())
      ? data.url.trim()
      : null;
  return (
    <section className={`${CARD_BG} text-center`}>
      <h2 className="text-xl font-bold text-[color:var(--pc-text)]">{heading}</h2>
      {data.text?.trim() && <p className={`text-sm mt-2 ${MUTED}`}>{data.text}</p>}
      {href && data.label?.trim() && (
        <a
          href={href}
          className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl font-semibold text-sm"
          style={{ backgroundColor: "var(--pc-primary)", color: "#ffffff" }}
        >
          {data.label}
          <ExternalLink className="w-4 h-4" />
        </a>
      )}
    </section>
  );
}

function CustomTextSection({ data }: { data: { text: string } }) {
  if (!data.text?.trim()) return null;
  return (
    <section className={CARD_BG}>
      <p className={`text-sm leading-relaxed whitespace-pre-line ${MUTED}`}>{data.text}</p>
    </section>
  );
}

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function CustomMediaSection({ data }: { data: { mediaUrl: string; caption?: string } }) {
  const url = data.mediaUrl?.trim();
  if (!url) return null;
  const youtubeId = extractYouTubeId(url);
  const isVideoFile = /\.(mp4|webm|mov|m4v|ogv)(\?|$)/i.test(url);
  const media = youtubeId ? (
    <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black/5">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
        title={data.caption ?? "Video"}
        className="absolute inset-0 w-full h-full"
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        loading="lazy"
      />
    </div>
  ) : isVideoFile ? (
    <video src={url} controls className="w-full rounded-lg max-h-[480px] object-contain bg-black/5" />
  ) : (
    <img src={url} alt={data.caption ?? ""} className="w-full rounded-lg max-h-[480px] object-contain" />
  );
  return (
    <section className={CARD_BG}>
      {media}
      {data.caption?.trim() && <p className={`text-xs mt-2 text-center ${MUTED}`}>{data.caption}</p>}
    </section>
  );
}

function ProfileNavbar({ navbar, sections }: { navbar: ProfileNavbar; sections: ProfileSection[] }) {
  if (!navbar.enabled) return null;
  const visibleIds = new Set(sections.filter((s) => s.visible).map((s) => s.id));
  let items = navbar.items.filter((it) => visibleIds.has(it.sectionId));
  if (items.length === 0) {
    items = sections
      .filter((s) => s.visible)
      .slice(0, 6)
      .map((s) => ({ id: s.id, label: s.title, sectionId: s.id }));
  }
  if (items.length === 0) return null;
  return (
    <nav className="sticky top-0 z-40 backdrop-blur bg-[color:color-mix(in_srgb,var(--pc-bg)_92%,white)] border-b border-[color:color-mix(in_srgb,var(--pc-text)_10%,transparent)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto py-2">
        {items.map((item) => (
          <a
            key={item.id}
            href={`#section-${item.sectionId}`}
            className="px-3 py-1.5 text-sm whitespace-nowrap rounded-lg text-[color:var(--pc-text)] hover:bg-[color:color-mix(in_srgb,var(--pc-text)_8%,transparent)]"
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

export function ProfileRenderer({
  user,
  profile,
  stats,
  badgeStanding,
  courses,
  sections,
  theme,
  navbar,
}: ProfileRendererProps) {
  const visibleSections = sections.filter((s) => s.visible);

  const sectionMap: Record<string, (section: ProfileSection) => React.ReactNode> = {
    hero: (section) => (
      <HeroSection
        user={user}
        profile={profile}
        badgeStanding={badgeStanding}
        theme={theme}
        courses={courses}
        section={section}
      />
    ),
    stats: (section) => <StatsSection stats={stats} color={theme.accentColor} title={section.title} layout={section.layout} />,
    badges: (section) => <BadgesSection badgeStanding={badgeStanding} title={section.title} />,
    bio: (section) => <BioSection profile={profile} title={section.title} layout={section.layout} />,
    courses: (section) => <CoursesSection courses={courses} user={user} title={section.title} />,
    social: (section) => <SocialSection profile={profile} title={section.title} />,
    testimonials: (section) => (
      <TestimonialsSection
        data={section.data as { items: { quote: string; author: string; role?: string }[] }}
        title={section.title}
        layout={section.layout}
      />
    ),
    faq: (section) => (
      <FaqSection data={section.data as { items: { question: string; answer: string }[] }} title={section.title} />
    ),
    why_learn: (section) => <WhyLearnSection data={section.data as { heading: string; points: string[] }} />,
    custom_html: (section) => <CustomHtmlSection data={section.data as { html: string; css: string; height?: number }} />,
    workshops: (section) => (
      <WorkshopsSection
        data={section.data as { items: { title: string; description?: string; link?: string }[] }}
        title={section.title}
      />
    ),
    experience: (section) => (
      <ExperienceSection
        data={section.data as { items: { title: string; organization?: string; period?: string; description?: string }[] }}
        title={section.title}
      />
    ),
    education: (section) => (
      <EducationSection
        data={section.data as { items: { degree: string; school?: string; period?: string; description?: string }[] }}
        title={section.title}
      />
    ),
    skills: (section) => (
      <SkillsSection data={section.data as { items: { name: string; level: number }[] }} title={section.title} />
    ),
    featured: (section) => (
      <FeaturedSection
        data={section.data as { items: { title: string; description?: string; url?: string }[] }}
        title={section.title}
      />
    ),
    cta: (section) => (
      <CtaSection data={section.data as { heading?: string; text?: string; label?: string; url?: string }} />
    ),
    custom_text: (section) => <CustomTextSection data={section.data as { text: string }} />,
    custom_media: (section) => (
      <CustomMediaSection data={section.data as { mediaUrl: string; caption?: string }} />
    ),
  };

  return (
    <div
      className="min-h-screen"
      style={
        {
          backgroundColor: theme.backgroundColor,
          color: theme.textColor,
          fontFamily: `var(--font-${theme.fontFamily.toLowerCase().replace(/\s+/g, "-")}), system-ui, sans-serif`,
          "--pc-primary": theme.primaryColor,
          "--pc-secondary": theme.secondaryColor,
          "--pc-accent": theme.accentColor,
          "--pc-bg": theme.backgroundColor,
          "--pc-text": theme.textColor,
        } as React.CSSProperties
      }
    >
      <ProfileNavbar navbar={navbar} sections={visibleSections} />
      {visibleSections.map((section) => {
        const renderer = sectionMap[section.type];
        if (!renderer) return null;
        const content = renderer(section);
        return section.type === "hero" ? (
          <div key={section.id} id={`section-${section.id}`} className="scroll-mt-20">
            {content}
          </div>
        ) : (
          <div
            key={section.id}
            id={`section-${section.id}`}
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 scroll-mt-20"
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
