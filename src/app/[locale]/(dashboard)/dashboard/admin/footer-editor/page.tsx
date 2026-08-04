"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Save,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  RefreshCcw,
  ExternalLink,
  Share2,
} from "lucide-react";
import type { SocialPlatform } from "@/lib/validations/nav-config";

const LOCALES = ["en", "ar"] as const;

const PLATFORM_OPTIONS: { value: SocialPlatform; label: string }[] = [
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "x", label: "X (Twitter)" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "whatsapp", label: "WhatsApp" },
];

interface FooterLink {
  id: string;
  label: string;
  href: string;
  external: boolean;
}

interface FooterGroup {
  id: string;
  title: string;
  links: FooterLink[];
}

interface SocialLinkRow {
  id: string;
  platform: SocialPlatform;
  url: string;
}

export default function AdminFooterEditor() {
  const [locale, setLocale] = useState<"en" | "ar">("en");
  const [groups, setGroups] = useState<FooterGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [customized, setCustomized] = useState(false);

  const [socialLinks, setSocialLinks] = useState<SocialLinkRow[]>([]);
  const [socialLoading, setSocialLoading] = useState(true);
  const [socialSaving, setSocialSaving] = useState(false);
  const [socialSaved, setSocialSaved] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setSocialLoading(true);
      try {
        const { getSocialLinks } = await import("@/actions/nav-config");
        const links = await getSocialLinks();
        setSocialLinks(
          links.map((l) => ({ id: crypto.randomUUID(), platform: l.platform, url: l.url }))
        );
      } catch (e) {
        setSocialError(String(e));
      } finally {
        setSocialLoading(false);
      }
    })();
  }, []);

  const updateSocialLink = (id: string, patch: Partial<SocialLinkRow>) => {
    setSocialLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const addSocialLink = () => {
    setSocialLinks((prev) => [
      ...prev,
      { id: crypto.randomUUID(), platform: "facebook", url: "" },
    ]);
  };

  const removeSocialLink = (id: string) => {
    setSocialLinks((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSaveSocial = async () => {
    setSocialSaving(true);
    setSocialSaved(false);
    setSocialError(null);
    try {
      const { saveSocialLinks } = await import("@/actions/nav-config");
      const seen = new Map<SocialPlatform, string>();
      for (const link of socialLinks) {
        const url = link.url.trim();
        if (!url) continue;
        seen.set(link.platform, url);
      }
      const links: { platform: SocialPlatform; url: string }[] = [];
      for (const [platform, url] of seen) links.push({ platform, url });
      await saveSocialLinks({ links });
      setSocialLinks(links.map((l) => ({ id: crypto.randomUUID(), ...l })));
      setSocialSaved(true);
    } catch (e) {
      setSocialError(String(e));
    } finally {
      setSocialSaving(false);
    }
  };

  const load = useCallback(async (loc: "en" | "ar") => {
    setLoading(true);
    setError(null);
    try {
      const { getSiteFooterForAdmin } = await import("@/actions/site-pages");
      const data = await getSiteFooterForAdmin(loc);
      setGroups((data?.groups ?? []).map((g: any) => ({ ...g, links: [...g.links] })));
      setCustomized(Boolean(data && data.groups.length > 0));
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(locale);
  }, [locale, load]);

  const updateGroup = (id: string, patch: Partial<FooterGroup>) => {
    setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  };

  const updateLink = (groupId: string, linkId: string, patch: Partial<FooterLink>) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, links: g.links.map((l) => (l.id === linkId ? { ...l, ...patch } : l)) }
          : g
      )
    );
  };

  const addGroup = () => {
    setGroups((prev) => [...prev, { id: crypto.randomUUID(), title: "New column", links: [] }]);
  };

  const removeGroup = (id: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== id));
  };

  const addLink = (groupId: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? { ...g, links: [...g.links, { id: crypto.randomUUID(), label: "", href: "", external: false }] }
          : g
      )
    );
  };

  const removeLink = (groupId: string, linkId: string) => {
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, links: g.links.filter((l) => l.id !== linkId) } : g))
    );
  };

  const move = (index: number, dir: -1 | 1) => {
    setGroups((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const { saveSiteFooter } = await import("@/actions/site-pages");
      await saveSiteFooter({
        locale,
        groups: groups
          .filter((g) => g.title.trim() || g.links.length > 0)
          .map((g) => ({
            id: g.id,
            title: g.title.trim() || "Column",
            links: g.links
              .filter((l) => l.label.trim() && l.href.trim())
              .map((l) => ({ id: l.id, label: l.label.trim(), href: l.href.trim(), external: l.external })),
          })),
      });
      setSaved(true);
      setCustomized(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleUseDefaults = async () => {
    setSaving(true);
    setError(null);
    try {
      const { saveSiteFooter } = await import("@/actions/site-pages");
      await saveSiteFooter({ locale, groups: [] });
      setGroups([]);
      setCustomized(false);
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" />
            Footer Editor
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Manage the footer link columns. When no config exists, the site falls back to the default
            translations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleUseDefaults}
            disabled={saving || !customized}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text disabled:opacity-50"
          >
            <RefreshCcw className="w-4 h-4" />
            Use defaults
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        {LOCALES.map((l) => (
          <button
            key={l}
            onClick={() => setLocale(l)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              locale === l ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}
      {saved && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400">
          Saved.
        </div>
      )}

      {!customized && !loading && (
        <div className="border border-dashed border-border rounded-xl p-6 text-center text-sm text-text-muted">
          {locale.toUpperCase()} footer is currently using default translations. Save a config below to
          customize it.
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-text-muted">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
        </div>
      ) : (
        <div className="space-y-4">
          {groups.length === 0 && (
            <p className="text-sm text-text-muted">No columns defined.</p>
          )}
          {groups.map((group, gi) => (
            <div key={group.id} className="border border-border rounded-xl bg-surface p-4">
              <div className="flex items-center gap-2 mb-3">
                <input
                  type="text"
                  value={group.title}
                  onChange={(e) => updateGroup(group.id, { title: e.target.value })}
                  placeholder="Column title"
                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm font-medium"
                />
                <div className="flex items-center">
                  <button
                    onClick={() => move(gi, -1)}
                    disabled={gi === 0}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => move(gi, 1)}
                    disabled={gi === groups.length - 1}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => removeGroup(group.id)}
                  className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {group.links.map((link) => (
                  <div key={link.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) => updateLink(group.id, link.id, { label: e.target.value })}
                      placeholder="Label"
                      className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
                    />
                    <input
                      type="text"
                      value={link.href}
                      onChange={(e) => updateLink(group.id, link.id, { href: e.target.value })}
                      placeholder="/path or https://…"
                      className="flex-[2] px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
                    />
                    <button
                      onClick={() => updateLink(group.id, link.id, { external: !link.external })}
                      title="Open in new tab"
                      className={`p-2 rounded-lg transition-colors ${
                        link.external
                          ? "bg-primary/10 text-primary"
                          : "text-text-muted hover:bg-surface-muted"
                      }`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => removeLink(group.id, link.id)}
                      className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => addLink(group.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text"
                >
                  <Plus className="w-3.5 h-3.5" /> Add link
                </button>
              </div>
            </div>
          ))}

          <button
            onClick={addGroup}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-dashed border-border rounded-lg hover:bg-surface-muted hover:text-text"
          >
            <Plus className="w-4 h-4" /> Add column
          </button>
        </div>
      )}

      {/* Social links (platform-wide) */}
      <div className="border border-border rounded-xl bg-surface p-6">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div>
            <h2 className="text-lg font-semibold text-text flex items-center gap-2">
              <Share2 className="w-5 h-5 text-primary" />
              Social Links
            </h2>
            <p className="text-sm text-text-muted mt-1">
              Platform-wide social media links shown in the footer bottom bar. Applies to all locales.
            </p>
          </div>
          <button
            onClick={handleSaveSocial}
            disabled={socialSaving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {socialSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save social links
          </button>
        </div>

        {socialError && (
          <div className="mb-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
            {socialError}
          </div>
        )}
        {socialSaved && (
          <div className="mb-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400">
            Social links saved.
          </div>
        )}

        {socialLoading ? (
          <div className="flex items-center justify-center py-8 text-text-muted">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
          </div>
        ) : (
          <div className="space-y-2">
            {socialLinks.length === 0 && (
              <p className="text-sm text-text-muted">
                No social links defined. The footer falls back to default platforms.
              </p>
            )}
            {socialLinks.map((link) => (
              <div key={link.id} className="flex items-center gap-2">
                <select
                  value={link.platform}
                  onChange={(e) => updateSocialLink(link.id, { platform: e.target.value as SocialPlatform })}
                  className="w-44 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
                >
                  {PLATFORM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={link.url}
                  onChange={(e) => updateSocialLink(link.id, { url: e.target.value })}
                  placeholder="https://…"
                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
                />
                <button
                  onClick={() => removeSocialLink(link.id)}
                  className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button
              onClick={addSocialLink}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-muted border border-dashed border-border rounded-lg hover:bg-surface-muted hover:text-text"
            >
              <Plus className="w-3.5 h-3.5" /> Add social link
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
