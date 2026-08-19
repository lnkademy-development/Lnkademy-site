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
} from "lucide-react";
import { CourseCard } from "@/components/courses/course-card";
import { CustomHtmlSandbox } from "@/components/instructor/custom-html-sandbox";
import type { ProfileSection, ProfileTheme } from "@/lib/validations/profile-layout";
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
    <div className="flex flex-col items-center p-4 bg-surface rounded-xl border border-border">
      <Icon className="w-5 h-5 mb-2" style={{ color }} />
      <div className="text-2xl font-bold text-text">{value}</div>
      <div className="text-xs text-text-muted mt-1">{label}</div>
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
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-text font-semibold text-sm shadow-lg hover:bg-white/90 transition-colors mt-4"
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
      {title && <h2 className="text-xl font-bold text-text mb-4">{title}</h2>}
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
    <section className="bg-surface rounded-xl border border-border p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-text">{title}</h2>
        <span className="px-3 py-1 text-xs font-semibold rounded-full bg-primary/10 text-primary">
          {badgeStanding.points} / {badgeStanding.maxAchievablePoints} points
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {badgeStanding.badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-lg border p-4 ${
              badge.earned
                ? "bg-surface-muted border-primary/30"
                : "bg-surface-muted/40 border-border opacity-60"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  badge.earned ? "bg-primary/15 text-primary" : "bg-border/40 text-text-muted"
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-sm font-semibold ${badge.earned ? "text-text" : "text-text-muted"}`}>
                    {badge.title}
                  </h3>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-secondary/15 text-secondary">
                    +{badge.points} pts
                  </span>
                </div>
                <p className="text-xs text-text-muted mt-1 line-clamp-2">{badge.description}</p>
                {badge.earned && badge.awardedAt && (
                  <p className="text-[10px] text-text-muted mt-1.5">
                    Earned {new Date(badge.awardedAt).toLocaleDateString()}
                  </p>
                )}
                {!badge.earned && (
                  <p className="text-[10px] text-text-muted mt-1.5 italic">Not yet earned</p>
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
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className={`text-xl font-bold text-text mb-4 ${centered ? "text-center" : ""}`}>{title}</h2>
      {split && profile.experience ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-text mb-2">About</h3>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{profile.bio}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-text mb-2">Experience</h3>
            <p className="text-text-muted text-sm leading-relaxed whitespace-pre-line">
              {profile.experience}
            </p>
          </div>
        </div>
      ) : (
        <>
          <p className={`text-text-muted leading-relaxed whitespace-pre-line ${centered ? "text-center" : ""}`}>{profile.bio}</p>
          {profile.experience && (
            <div className="mt-4 pt-4 border-t border-border">
              <h3 className="text-sm font-semibold text-text mb-2">Experience</h3>
              <p className="text-text-muted text-sm leading-relaxed whitespace-pre-line">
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
        <h2 className="text-xl font-bold text-text">
          {title}
          <span className="text-sm font-normal text-text-muted ml-2">({courses.length})</span>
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
        <div className="bg-surface rounded-xl border border-border p-12 text-center">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-4" />
          <p className="text-text-muted">No published courses yet — check back soon!</p>
        </div>
      )}
    </section>
  );
}

function SocialSection({ profile, title }: { profile: ProfileRendererProps["profile"]; title: string }) {
  const links = Object.entries(profile.socialLinks).filter(([, url]) => url);
  if (links.length === 0) return null;
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">{title}</h2>
      <div className="flex flex-wrap gap-3">
        {links.map(([platform, url]) => (
          <a
            key={platform}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-surface-muted rounded-lg text-sm text-text hover:bg-border transition-colors"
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
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">{title}</h2>
      <div className={`grid gap-4 ${columns}`}>
        {data.items.map((item, i) => (
          <div key={i} className="bg-surface-muted rounded-lg p-4 border border-border">
            <Quote className="w-5 h-5 text-text-muted mb-2" />
            <p className="text-sm text-text italic mb-3">&ldquo;{item.quote}&rdquo;</p>
            <div>
              <p className="text-sm font-medium text-text">{item.author}</p>
              {item.role && <p className="text-xs text-text-muted">{item.role}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FaqSection({ data, title }: { data: { items: { question: string; answer: string }[] }; title: string }) {
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">{title}</h2>
      <div className="space-y-3">
        {data.items.map((item, i) => (
          <div key={i} className="border-b border-border last:border-b-0 pb-3 last:pb-0">
            <div className="flex items-start gap-2">
              <HelpCircle className="w-4 h-4 text-text-muted mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-text">{item.question}</p>
                <p className="text-sm text-text-muted mt-1">{item.answer}</p>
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
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">{data.heading}</h2>
      <ul className="space-y-2">
        {data.points.map((point, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-text-muted">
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
    <section className="bg-surface rounded-xl border border-border p-6">
      <CustomHtmlSandbox
        html={sanitizeCustomHtml(data.html)}
        css={sanitizeCss(data.css)}
        height={data.height ?? CUSTOM_HTML_DEFAULT_HEIGHT}
        origin={SITE_ORIGIN}
      />
    </section>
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
  };

  return (
    <div className="min-h-screen bg-surface-alt" style={{ fontFamily: `var(--font-${theme.fontFamily.toLowerCase().replace(/\s+/g, "-")}), system-ui, sans-serif` }}>
      {visibleSections.map((section) => {
        if (section.type === "hero") {
          return <div key={section.id}>{sectionMap.hero(section)}</div>;
        }
        if (section.type === "testimonials" && section.data && "items" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <TestimonialsSection data={section.data as { items: { quote: string; author: string; role?: string }[] }} title={section.title} layout={section.layout} />
            </div>
          );
        }
        if (section.type === "faq" && section.data && "items" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <FaqSection data={section.data as { items: { question: string; answer: string }[] }} title={section.title} />
            </div>
          );
        }
        if (section.type === "why_learn" && section.data && "heading" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <WhyLearnSection data={section.data as { heading: string; points: string[] }} />
            </div>
          );
        }
        if (section.type === "custom_html" && section.data && "html" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <CustomHtmlSection data={section.data as { html: string; css: string; height?: number }} />
            </div>
          );
        }
        if (sectionMap[section.type]) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              {sectionMap[section.type](section)}
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
