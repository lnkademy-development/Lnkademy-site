"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Search, X, BookOpen, Award } from "lucide-react";

interface FilterBarProps {
  categories: { id: string; name: string; slug: string; _count: { courses: number } }[];
  currentFilters: {
    category?: string;
    level?: string;
    language?: string;
    minPrice?: string;
    maxPrice?: string;
    minRating?: string;
    search?: string;
    sort?: string;
    type?: string;
  };
  showTypeFilter?: boolean;
  courseCount?: number;
  diplomaCount?: number;
}

export function FilterBar({ categories, currentFilters, showTypeFilter, courseCount, diplomaCount }: FilterBarProps) {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const LEVELS = [
    { value: "", label: t('catalog.filters.allLevels') },
    { value: "BEGINNER", label: t('catalog.filters.beginner') },
    { value: "INTERMEDIATE", label: t('catalog.filters.intermediate') },
    { value: "ADVANCED", label: t('catalog.filters.advanced') },
  ];

  const LANGUAGES = [
    { value: "", label: t('catalog.filters.allLanguages') },
    { value: "EN", label: t('course.languageEnglish') },
    { value: "AR", label: t('course.languageArabic') },
  ];

  const PRICE_LABELS = [
    t('catalog.filters.anyPrice'),
    t('catalog.filters.free'),
    t('catalog.filters.range', { min: 1, max: 250, currency: 'EGP' }),
    t('catalog.filters.range', { min: 250, max: 500, currency: 'EGP' }),
    t('catalog.filters.rangeMin', { min: 500, currency: 'EGP' }),
  ];

  const RATING_LABELS = [
    t('catalog.filters.anyRating'),
    t('catalog.filters.ratingUp', { rating: 4.5 }),
    t('catalog.filters.ratingUp', { rating: 4.0 }),
    t('catalog.filters.ratingUp', { rating: 3.5 }),
  ];

  const SORT_OPTIONS = [
    { value: "popular", label: t('catalog.filters.popular') },
    { value: "newest", label: t('catalog.filters.newest') },
    { value: "rating", label: t('catalog.filters.rating') },
    { value: "price-low", label: t('catalog.filters.priceLow') },
    { value: "price-high", label: t('catalog.filters.priceHigh') },
    { value: "display", label: t('catalog.filters.displayOrder', { defaultValue: 'Display Order' }) },
  ];

  const TYPE_OPTIONS = [
    { value: "all", label: t('catalog.filters.allTypes', { defaultValue: 'All' }), icon: null },
    { value: "courses", label: t('catalog.filters.courses', { defaultValue: 'Courses' }), icon: BookOpen },
    { value: "diplomas", label: t('catalog.filters.diplomas', { defaultValue: 'Diplomas' }), icon: Award },
  ];

  const PRICE_RANGES = [
    { value: "", label: PRICE_LABELS[0] },
    { value: "0-0", label: PRICE_LABELS[1] },
    { value: "1-250", label: PRICE_LABELS[2] },
    { value: "250-500", label: PRICE_LABELS[3] },
    { value: "500-999999", label: PRICE_LABELS[4] },
  ];

  const RATING_OPTIONS = [
    { value: "", label: RATING_LABELS[0] },
    { value: "4.5", label: RATING_LABELS[1] },
    { value: "4.0", label: RATING_LABELS[2] },
    { value: "3.5", label: RATING_LABELS[3] },
  ];

  const isDiplomaOnly = currentFilters.type === "diplomas";

  const updateFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      startTransition(() => {
        router.push(`/courses?${params.toString()}`, { scroll: false });
      });
    },
    [router, searchParams, startTransition]
  );

  const clearAll = useCallback(() => {
    startTransition(() => {
      router.push("/courses", { scroll: false });
    });
  }, [router, startTransition]);

  const hasActiveFilters = Object.values(currentFilters).some(
    (v) => v && v !== "" && v !== "popular" && v !== "all"
  );

  return (
    <div className="space-y-4">
      {/* Type filter pills */}
      {showTypeFilter && (
        <div className="flex items-center gap-2">
          {TYPE_OPTIONS.map((opt) => {
            const isActive = (currentFilters.type ?? "all") === opt.value;
            const Icon = opt.icon;
            return (
              <button
                key={opt.value}
                onClick={() => updateFilter("type", opt.value === "all" ? "" : opt.value)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full border transition-colors ${
                  isActive
                    ? "bg-primary text-white border-primary"
                    : "bg-surface text-text-muted border-border hover:border-primary/50 hover:text-text"
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {opt.label}
                {opt.value === "courses" && courseCount !== undefined && (
                  <span className={`text-xs ${isActive ? "text-white/80" : "text-text-muted"}`}>
                    ({courseCount})
                  </span>
                )}
                {opt.value === "diplomas" && diplomaCount !== undefined && (
                  <span className={`text-xs ${isActive ? "text-white/80" : "text-text-muted"}`}>
                    ({diplomaCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          placeholder={isDiplomaOnly ? t('diploma.catalog.searchPlaceholder', { defaultValue: 'Search diplomas...' }) : t('catalog.searchPlaceholder')}
          defaultValue={currentFilters.search ?? ""}
          onChange={(e) => {
            const timeout = setTimeout(() => updateFilter("search", e.target.value), 300);
            return () => clearTimeout(timeout);
          }}
          className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg bg-surface text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm"
        />
      </div>

      {/* Filter row */}
      <div className="flex flex-wrap gap-3">
        {/* Category */}
        <select
          value={currentFilters.category ?? ""}
          onChange={(e) => updateFilter("category", e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          <option value="">{t('catalog.filters.allCategories')}</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name} ({cat._count.courses})
            </option>
          ))}
        </select>

        {/* Level — hidden for diploma-only view */}
        {!isDiplomaOnly && (
          <select
            value={currentFilters.level ?? ""}
            onChange={(e) => updateFilter("level", e.target.value)}
            className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
          >
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        )}

        {/* Language — hidden for diploma-only view */}
        {!isDiplomaOnly && (
          <select
            value={currentFilters.language ?? ""}
            onChange={(e) => updateFilter("language", e.target.value)}
            className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        )}

        {/* Price Range */}
        <select
          value={
            currentFilters.minPrice !== undefined || currentFilters.maxPrice !== undefined
              ? `${currentFilters.minPrice ?? "0"}-${currentFilters.maxPrice ?? "999999"}`
              : ""
          }
          onChange={(e) => {
            const [min, max] = e.target.value.split("-");
            if (e.target.value) {
              updateFilter("minPrice", min);
              updateFilter("maxPrice", max);
            } else {
              updateFilter("minPrice", "");
              updateFilter("maxPrice", "");
            }
          }}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          {PRICE_RANGES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        {/* Rating */}
        <select
          value={currentFilters.minRating ?? ""}
          onChange={(e) => updateFilter("minRating", e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          {RATING_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        {/* Sort */}
        <select
          value={currentFilters.sort ?? "popular"}
          onChange={(e) => updateFilter("sort", e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer ml-auto"
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Active filters + clear */}
      {hasActiveFilters && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted">{t('catalog.filters.activeFilters')}:</span>
          {currentFilters.type && currentFilters.type !== "all" && (
            <FilterChip
              label={TYPE_OPTIONS.find((t) => t.value === currentFilters.type)?.label ?? currentFilters.type}
              onRemove={() => updateFilter("type", "")}
            />
          )}
          {currentFilters.category && (
            <FilterChip
              label={categories.find((c) => c.slug === currentFilters.category)?.name ?? currentFilters.category}
              onRemove={() => updateFilter("category", "")}
            />
          )}
          {currentFilters.level && (
            <FilterChip
              label={LEVELS.find((l) => l.value === currentFilters.level)?.label ?? currentFilters.level}
              onRemove={() => updateFilter("level", "")}
            />
          )}
          {currentFilters.language && (
            <FilterChip
              label={LANGUAGES.find((l) => l.value === currentFilters.language)?.label ?? currentFilters.language}
              onRemove={() => updateFilter("language", "")}
            />
          )}
          {currentFilters.search && (
            <FilterChip
              label={`"${currentFilters.search}"`}
              onRemove={() => updateFilter("search", "")}
            />
          )}
          <button
            onClick={clearAll}
            className="text-xs text-primary hover:text-primary-light ml-2"
          >
            {t('catalog.filters.clearFilters')}
          </button>
          {isPending && <span className="text-xs text-text-muted ml-2">{t('common.loading')}</span>}
        </div>
      )}
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 bg-primary/10 text-primary text-xs rounded-full">
      {label}
      <button onClick={onRemove} className="hover:text-primary-dark">
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}
