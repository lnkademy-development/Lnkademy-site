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
} from "lucide-react";
import { CourseCard } from "@/components/courses/course-card";
import type { ProfileSection, ProfileTheme } from "@/lib/validations/profile-layout";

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
  };
  stats: {
    totalStudents: number;
    publishedCourses: number;
    averageRating: number;
    yearsActive: number;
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

function HeroSection({
  user,
  profile,
  theme,
}: {
  user: ProfileRendererProps["user"];
  profile: ProfileRendererProps["profile"];
  theme: ProfileTheme;
}) {
  const bgStyle =
    theme.bannerStyle === "gradient"
      ? { background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.accentColor})` }
      : theme.bannerStyle === "image" && theme.bannerImageUrl
        ? {
            backgroundImage: `url(${theme.bannerImageUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }
        : { backgroundColor: theme.primaryColor };

  return (
    <div className="text-white" style={bgStyle}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold text-white shrink-0 overflow-hidden">
            {theme.logoUrl ? (
              <img src={theme.logoUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : user.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name.charAt(0)
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl md:text-3xl font-bold">{user.name}</h1>
              {profile.verified && <BadgeCheck className="w-6 h-6 text-white" />}
            </div>
            <p className="text-white/70 text-sm mb-3">@{user.username}</p>
            {profile.domains.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {profile.domains.map((domain) => (
                  <span
                    key={domain}
                    className="px-3 py-1 text-xs font-medium rounded-full bg-white/15 text-white/90"
                  >
                    {domain}
                  </span>
                ))}
              </div>
            )}
            {Object.keys(profile.socialLinks).length > 0 && (
              <div className="flex items-center gap-2">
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
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatsSection({
  stats,
  color,
}: {
  stats: ProfileRendererProps["stats"];
  color: string;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
  );
}

function BioSection({ profile }: { profile: ProfileRendererProps["profile"] }) {
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">About</h2>
      <p className="text-text-muted leading-relaxed whitespace-pre-line">{profile.bio}</p>
      {profile.experience && (
        <div className="mt-4 pt-4 border-t border-border">
          <h3 className="text-sm font-semibold text-text mb-2">Experience</h3>
          <p className="text-text-muted text-sm leading-relaxed whitespace-pre-line">
            {profile.experience}
          </p>
        </div>
      )}
    </section>
  );
}

function CoursesSection({
  courses,
  user,
}: {
  courses: ProfileRendererProps["courses"];
  user: ProfileRendererProps["user"];
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-text">
          Published Courses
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
                instructor: { id: user.id, name: user.name, username: user.username },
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

function SocialSection({ profile }: { profile: ProfileRendererProps["profile"] }) {
  const links = Object.entries(profile.socialLinks).filter(([, url]) => url);
  if (links.length === 0) return null;
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">Connect</h2>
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

function TestimonialsSection({ data }: { data: { items: { quote: string; author: string; role?: string }[] } }) {
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">Testimonials</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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

function FaqSection({ data }: { data: { items: { question: string; answer: string }[] } }) {
  return (
    <section className="bg-surface rounded-xl border border-border p-6">
      <h2 className="text-xl font-bold text-text mb-4">Frequently Asked Questions</h2>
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

export function ProfileRenderer({
  user,
  profile,
  stats,
  courses,
  sections,
  theme,
}: ProfileRendererProps) {
  const visibleSections = sections.filter((s) => s.visible);

  const sectionMap: Record<string, React.ReactNode> = {
    hero: <HeroSection user={user} profile={profile} theme={theme} />,
    stats: <StatsSection stats={stats} color={theme.accentColor} />,
    bio: <BioSection profile={profile} />,
    courses: <CoursesSection courses={courses} user={user} />,
    social: <SocialSection profile={profile} />,
  };

  return (
    <div className="min-h-screen bg-surface-alt" style={{ fontFamily: `var(--font-${theme.fontFamily.toLowerCase().replace(/\s+/g, "-")}), system-ui, sans-serif` }}>
      {visibleSections.map((section) => {
        if (section.type === "hero") {
          return <div key={section.id}>{sectionMap.hero}</div>;
        }
        if (section.type === "testimonials" && section.data && "items" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <TestimonialsSection data={section.data as { items: { quote: string; author: string; role?: string }[] }} />
            </div>
          );
        }
        if (section.type === "faq" && section.data && "items" in section.data) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <FaqSection data={section.data as { items: { question: string; answer: string }[] }} />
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
        if (sectionMap[section.type]) {
          return (
            <div key={section.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              {sectionMap[section.type]}
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
