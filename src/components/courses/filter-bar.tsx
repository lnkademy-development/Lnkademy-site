"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Search, X } from "lucide-react";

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
  };
}

const LEVELS = [
  { value: "", label: "All Levels" },
  { value: "BEGINNER", label: "Beginner" },
  { value: "INTERMEDIATE", label: "Intermediate" },
  { value: "ADVANCED", label: "Advanced" },
];

const LANGUAGES = [
  { value: "", label: "All Languages" },
  { value: "EN", label: "English" },
  { value: "AR", label: "Arabic" },
];

const SORT_OPTIONS = [
  { value: "popular", label: "Most Popular" },
  { value: "newest", label: "Newest" },
  { value: "rating", label: "Highest Rated" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
];

const PRICE_RANGES = [
  { value: "", label: "Any Price" },
  { value: "0-0", label: "Free" },
  { value: "1-250", label: "Under 250 EGP" },
  { value: "250-500", label: "250 - 500 EGP" },
  { value: "500-999999", label: "500+ EGP" },
];

const RATING_OPTIONS = [
  { value: "", label: "Any Rating" },
  { value: "4.5", label: "4.5 & up" },
  { value: "4.0", label: "4.0 & up" },
  { value: "3.5", label: "3.5 & up" },
];

export function FilterBar({ categories, currentFilters }: FilterBarProps) {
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
    (v) => v && v !== "" && v !== "popular"
  );

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          placeholder="Search courses..."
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
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name} ({cat._count.courses})
            </option>
          ))}
        </select>

        {/* Level */}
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

        {/* Language */}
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
          <span className="text-xs text-text-muted">Active filters:</span>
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
            Clear all
          </button>
          {isPending && <span className="text-xs text-text-muted ml-2">Loading...</span>}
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
