"use client";

import { useCallback, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { DiplomaCard, type DiplomaCardData } from "@/components/diplomas/diploma-card";

type CategoryData = {
  id: string;
  name: string;
  slug: string;
  _count: { courses: number };
};

type InstructorData = {
  id: string;
  name: string;
  username: string | null;
  verified: boolean;
};

interface DiplomaCatalogClientProps {
  diplomas: DiplomaCardData[];
  total: number;
  categories: CategoryData[];
  instructors: InstructorData[];
  currentFilters: Record<string, string | undefined>;
  page: number;
  pageSize: number;
}

const SORT_OPTIONS = [
  { value: "newest", key: "sortNewest" },
  { value: "popular", key: "sortPopular" },
  { value: "rating", key: "sortRating" },
  { value: "price-low", key: "sortPriceLow" },
  { value: "price-high", key: "sortPriceHigh" },
  { value: "title", key: "sortTitle" },
] as const;

export function DiplomaCatalogClient({
  diplomas,
  total,
  categories,
  instructors,
  currentFilters,
  page,
  pageSize,
}: DiplomaCatalogClientProps) {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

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
        router.push(`/diplomas?${params.toString()}`, { scroll: false });
      });
    },
    [router, searchParams, startTransition],
  );

  const goToPage = useCallback(
    (nextPage: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextPage <= 1) {
        params.delete("page");
      } else {
        params.set("page", String(nextPage));
      }
      startTransition(() => {
        router.push(`/diplomas?${params.toString()}`, { scroll: false });
      });
    },
    [router, searchParams, startTransition],
  );

  const clearAll = useCallback(() => {
    startTransition(() => {
      router.push("/diplomas", { scroll: false });
    });
  }, [router, startTransition]);

  const hasActiveFilters = Object.entries(currentFilters).some(
    ([key, v]) => v && v !== "" && key !== "sort" && key !== "page",
  );

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          placeholder={t('diploma.catalog.searchPlaceholder')}
          defaultValue={currentFilters.search ?? ""}
          onChange={(e) => {
            const timeout = setTimeout(() => updateFilter("search", e.target.value), 300);
            return () => clearTimeout(timeout);
          }}
          className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg bg-surface text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm"
        />
      </div>

      {/* Filter row */}
      <div className="mt-4 flex flex-wrap gap-3">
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

        <select
          value={currentFilters.instructor ?? ""}
          onChange={(e) => updateFilter("instructor", e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer"
        >
          <option value="">{t('diploma.catalog.allInstructors')}</option>
          {instructors.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.name}
            </option>
          ))}
        </select>

        <select
          value={currentFilters.sort ?? "newest"}
          onChange={(e) => updateFilter("sort", e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer ml-auto"
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>
              {t(`diploma.catalog.${s.key}`)}
            </option>
          ))}
        </select>
      </div>

      {/* Active filters + clear */}
      {hasActiveFilters && (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-text-muted">{t('catalog.filters.activeFilters')}:</span>
          {currentFilters.category && (
            <FilterChip
              label={categories.find((c) => c.slug === currentFilters.category)?.name ?? currentFilters.category}
              onRemove={() => updateFilter("category", "")}
            />
          )}
          {currentFilters.instructor && (
            <FilterChip
              label={instructors.find((i) => i.id === currentFilters.instructor)?.name ?? currentFilters.instructor}
              onRemove={() => updateFilter("instructor", "")}
            />
          )}
          {currentFilters.search && (
            <FilterChip label={`"${currentFilters.search}"`} onRemove={() => updateFilter("search", "")} />
          )}
          <button onClick={clearAll} className="text-xs text-primary hover:text-primary-light ml-2">
            {t('catalog.filters.clearFilters')}
          </button>
          {isPending && <span className="text-xs text-text-muted ml-2">{t('common.loading')}</span>}
        </div>
      )}

      {/* Results */}
      <div className="mt-6">
        <p className="text-sm text-text-muted mb-4">
          {t('diploma.catalog.resultsCount', { count: total })}
        </p>

        {diplomas.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-text-muted text-lg">{t('diploma.catalog.noResults')}</p>
            <p className="text-text-muted text-sm mt-2">{t('diploma.catalog.noResultsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {diplomas.map((diploma) => (
              <DiplomaCard key={diploma.id} diploma={diploma} />
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-4">
          <button
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
            className="px-4 py-2 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('diploma.catalog.previous')}
          </button>
          <span className="text-sm text-text-muted">
            {t('diploma.catalog.pageInfo', { current: page, total: totalPages })}
          </span>
          <button
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className="px-4 py-2 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {t('diploma.catalog.next')}
          </button>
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
