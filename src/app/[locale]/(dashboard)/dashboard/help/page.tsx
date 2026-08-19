"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HelpCircle,
  Loader2,
  Play,
  ExternalLink,
  BookOpen,
  AlertTriangle,
} from "lucide-react";
import {
  getMyHelpRoles,
  isHelpTabEnabled,
  type HelpContent,
  type HelpArticle,
  type HelpRoleKey,
} from "@/actions/help-content";

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function VideoEmbed({ url, title }: { url: string; title: string }) {
  const videoId = extractYouTubeId(url);
  if (!videoId) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-3 p-4 bg-surface border border-border rounded-xl hover:bg-surface-muted transition-colors"
      >
        <div className="w-12 h-12 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
          <Play className="w-6 h-6 text-red-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text truncate">{title || url}</p>
          <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
            <ExternalLink className="w-3 h-3" /> Open video
          </p>
        </div>
      </a>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden border border-border bg-black aspect-video">
      <iframe
        src={`https://www.youtube.com/embed/${videoId}`}
        title={title || "YouTube video"}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="w-full h-full"
      />
    </div>
  );
}

function ArticleCard({ article }: { article: HelpArticle }) {
  return (
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block p-4 bg-surface border border-border rounded-xl hover:bg-surface-muted hover:border-primary/30 transition-colors"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <BookOpen className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-text truncate">{article.title}</h3>
          {article.description && (
            <p className="text-xs text-text-muted mt-1 line-clamp-2">{article.description}</p>
          )}
          <p className="text-[11px] text-primary flex items-center gap-1 mt-1.5">
            <ExternalLink className="w-3 h-3" /> Read Article
          </p>
        </div>
      </div>
    </a>
  );
}

function RoleTabLabel({ role, t }: { role: HelpRoleKey; t: (key: string) => string }) {
  switch (role) {
    case "student":
      return <>{t("nav.student")}</>;
    case "instructor":
      return <>{t("nav.instructor")}</>;
    case "volunteer":
      return <>{t("nav.volunteer")}</>;
    case "affiliate":
      return <>{t("nav.affiliates")}</>;
  }
}

function HelpContentDisplay({
  content,
  locale,
  t,
}: {
  content: HelpContent;
  locale: string;
  t: (key: string) => string;
}) {
  const lang = locale === "ar" ? "ar" : "en";
  const langContent =
    content?.[lang] ?? content?.en ?? { videoUrl: "", videoTitle: "", articles: [] };
  const hasVideo = Boolean(langContent.videoUrl);
  const hasArticles = langContent.articles.length > 0;
  const isEmpty = !hasVideo && !hasArticles;

  if (isEmpty) {
    return (
      <div className="text-center py-16 bg-surface border border-border rounded-2xl">
        <HelpCircle className="w-12 h-12 text-text-muted mx-auto mb-3" />
        <p className="text-sm text-text-muted">{t("dashboard.help.noContent")}</p>
      </div>
    );
  }

  return (
    <>
      {hasVideo && (
        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text flex items-center gap-2 mb-4">
            <Play className="w-5 h-5 text-primary" />
            {t("dashboard.help.videoSection")}
          </h2>
          <VideoEmbed url={langContent.videoUrl} title={langContent.videoTitle} />
          {langContent.videoTitle && (
            <p className="text-sm font-medium text-text mt-3">{langContent.videoTitle}</p>
          )}
        </div>
      )}

      {hasArticles && (
        <div className="bg-surface border border-border rounded-2xl p-6">
          <h2 className="text-lg font-bold text-text flex items-center gap-2 mb-4">
            <BookOpen className="w-5 h-5 text-primary" />
            {t("dashboard.help.articlesSection")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {langContent.articles.map((article, i) => (
              <ArticleCard key={i} article={article} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export default function HelpPage() {
  const t = useTranslations();
  const locale = t("locale") === "ar" ? "ar" : "en";
  const [roles, setRoles] = useState<HelpRoleKey[]>([]);
  const [defaultRole, setDefaultRole] = useState<HelpRoleKey>("student");
  const [activeRole, setActiveRole] = useState<HelpRoleKey>("student");
  const [roleContent, setRoleContent] = useState<Record<HelpRoleKey, HelpContent> | null>(null);
  const [loading, setLoading] = useState(true);
  const [featureEnabled, setFeatureEnabled] = useState(true);

  useEffect(() => {
    isHelpTabEnabled()
      .then((enabled) => {
        setFeatureEnabled(enabled);
        if (enabled) {
          return getMyHelpRoles();
        }
        return null;
      })
      .then((data) => {
        if (data) {
          setRoles(data.roles);
          setDefaultRole(data.defaultRole);
          setActiveRole(data.defaultRole);
          setRoleContent(data.content);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!featureEnabled) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <HelpCircle className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">
              {t("dashboard.help.title")}
            </h1>
          </div>
        </div>
        <div className="text-center py-16 bg-surface border border-border rounded-2xl">
          <AlertTriangle className="w-12 h-12 text-warning mx-auto mb-3" />
          <p className="text-sm text-text-muted">
            {t("dashboard.help.featureDisabled")}
          </p>
        </div>
      </div>
    );
  }

  const hasMultipleRoles = roles.length > 1;
  const currentContent = roleContent?.[activeRole] ?? {
    en: { videoUrl: "", videoTitle: "", articles: [] },
    ar: { videoUrl: "", videoTitle: "", articles: [] },
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <HelpCircle className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">
            {t("dashboard.help.title")}
          </h1>
          <p className="text-sm text-text-muted mt-0.5">
            {t("dashboard.help.subtitle")}
          </p>
        </div>
      </div>

      {/* Role Tabs — only shown when user has multiple roles */}
      {hasMultipleRoles && (
        <div className="bg-surface border border-border rounded-2xl p-1.5 flex gap-1.5 overflow-x-auto">
          {roles.map((role) => (
            <button
              key={role}
              onClick={() => setActiveRole(role)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                activeRole === role
                  ? "bg-primary text-white shadow-sm"
                  : "text-text-muted hover:text-text hover:bg-surface-muted"
              }`}
            >
              <RoleTabLabel role={role} t={t} />
            </button>
          ))}
        </div>
      )}

      {/* Single-role label — subtle indicator when only one role */}
      {!hasMultipleRoles && roles.length === 1 && (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface border border-border rounded-lg font-medium">
            <RoleTabLabel role={roles[0]} t={t} />
          </span>
        </div>
      )}

      {/* Content */}
      <HelpContentDisplay content={currentContent} locale={locale} t={t} />
    </div>
  );
}
