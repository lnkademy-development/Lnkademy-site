"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Compass,
  Save,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
} from "lucide-react";

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

export default function AdminNavConfig() {
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(true);
  const [pinned, setPinned] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ getCategories }, { getExploreConfig }] = await Promise.all([
        import("@/actions/category"),
        import("@/actions/nav-config"),
      ]);
      const [cats, config] = await Promise.all([getCategories(), getExploreConfig()]);
      setCategories(cats.map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })));
      setEnabled(config.enabled);
      setPinned(config.pinned.filter((slug: string) => cats.some((c: any) => c.slug === slug)));
      setHidden(config.hidden.filter((slug: string) => cats.some((c: any) => c.slug === slug)));
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pinnedCats = pinned
    .map((slug) => categories.find((c) => c.slug === slug))
    .filter((c): c is CategoryOption => Boolean(c));
  const availableCats = categories.filter(
    (c) => !pinned.includes(c.slug) && !hidden.includes(c.slug)
  );

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const { saveExploreConfig } = await import("@/actions/nav-config");
      const cleanHidden = hidden.filter((slug) => !pinned.includes(slug));
      await saveExploreConfig({ enabled, pinned, hidden: cleanHidden });
      setHidden(cleanHidden);
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    try {
      const { saveExploreConfig } = await import("@/actions/nav-config");
      await saveExploreConfig({ enabled: true, pinned: [], hidden: [] });
      setEnabled(true);
      setPinned([]);
      setHidden([]);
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
            <Compass className="w-6 h-6 text-primary" />
            Navigation
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Control the Explore menu. Pinned categories appear first, hidden categories are
            excluded. With no curation, all categories show automatically.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text disabled:opacity-50"
          >
            Reset to defaults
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

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}
      {saved && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400">
          Saved. The public site now reflects these settings.
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-text-muted">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
        </div>
      ) : (
        <div className="space-y-6">
          {/* Visibility */}
          <div className="border border-border rounded-xl bg-surface p-6">
            <h2 className="text-lg font-semibold text-text flex items-center gap-2 mb-2">
              {enabled ? <Eye className="w-5 h-5 text-primary" /> : <EyeOff className="w-5 h-5 text-primary" />}
              Visibility
            </h2>
            <p className="text-sm text-text-muted mb-4">
              When disabled, the Explore menu is hidden from the header (desktop and mobile).
            </p>
            <button
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex items-center h-7 w-12 rounded-full transition-colors ${
                enabled ? "bg-primary" : "bg-border"
              }`}
              aria-pressed={enabled}
            >
              <span
                className={`inline-block w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                  enabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
            <span className="ml-3 text-sm font-medium text-text">
              {enabled ? "Explore menu is visible" : "Explore menu is hidden"}
            </span>
          </div>

          {/* Pinned categories */}
          <div className="border border-border rounded-xl bg-surface p-6">
            <h2 className="text-lg font-semibold text-text mb-2">Pinned categories</h2>
            <p className="text-sm text-text-muted mb-4">
              Pinned categories appear at the top of the Explore menu in the order below.
            </p>

            {pinnedCats.length === 0 && (
              <p className="text-sm text-text-muted mb-4">
                No pinned categories. All categories appear in their default order.
              </p>
            )}

            <div className="space-y-2 mb-4">
              {pinnedCats.map((cat, index) => (
                <div
                  key={cat.slug}
                  className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg bg-surface-alt"
                >
                  <span className="flex-1 text-sm font-medium text-text">{cat.name}</span>
                  <button
                    onClick={() =>
                      setPinned((prev) => {
                        const next = [...prev];
                        const target = index - 1;
                        if (target < 0) return prev;
                        [next[index], next[target]] = [next[target], next[index]];
                        return next;
                      })
                    }
                    disabled={index === 0}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      setPinned((prev) => {
                        const next = [...prev];
                        const target = index + 1;
                        if (target >= next.length) return prev;
                        [next[index], next[target]] = [next[target], next[index]];
                        return next;
                      })
                    }
                    disabled={index === pinnedCats.length - 1}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setPinned((prev) => prev.filter((s) => s !== cat.slug))}
                    className="p-1.5 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {availableCats.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  id="pin-select"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setPinned((prev) => [...prev, e.target.value]);
                  }}
                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
                >
                  <option value="">Select a category to pin…</option>
                  {availableCats.map((cat) => (
                    <option key={cat.slug} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    const select = document.getElementById("pin-select") as HTMLSelectElement | null;
                    if (select?.value) {
                      setPinned((prev) => [...prev, select.value]);
                      select.value = "";
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text"
                >
                  <Plus className="w-4 h-4" /> Pin
                </button>
              </div>
            )}
          </div>

          {/* Hidden categories */}
          <div className="border border-border rounded-xl bg-surface p-6">
            <h2 className="text-lg font-semibold text-text mb-2">Hidden categories</h2>
            <p className="text-sm text-text-muted mb-4">
              Hidden categories are removed from the Explore menu.
            </p>

            {categories.length === 0 ? (
              <p className="text-sm text-text-muted">No categories available.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {categories.map((cat) => (
                  <label
                    key={cat.slug}
                    className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={hidden.includes(cat.slug)}
                      onChange={(e) =>
                        setHidden((prev) =>
                          e.target.checked
                            ? [...prev, cat.slug]
                            : prev.filter((s) => s !== cat.slug)
                        )
                      }
                      className="accent-primary"
                    />
                    <span className="text-sm text-text">{cat.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
