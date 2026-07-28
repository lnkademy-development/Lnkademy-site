"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, Compass } from "lucide-react";
import { getCategories } from "@/actions/category";

interface MegaCategory {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

export function ExploreMegaMenu() {
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<MegaCategory[]>([]);
  const [loaded, setLoaded] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadCategories = useCallback(async () => {
    if (loaded) return;
    try {
      const cats = await getCategories();
      setCategories(cats);
      setLoaded(true);
    } catch {
      // Silent fail — menu will show empty state
    }
  }, [loaded]);

  const openMenu = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    loadCategories();
    setOpen(true);
  }, [loadCategories]);

  const closeMenu = useCallback(() => {
    closeTimeoutRef.current = setTimeout(() => {
      setOpen(false);
    }, 150);
  }, []);

  const cancelClose = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }, []);

  const toggleMenu = useCallback(() => {
    if (open) {
      setOpen(false);
    } else {
      openMenu();
    }
  }, [open, openMenu]);

  // Keyboard handling
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    },
    []
  );

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  return (
    <div
      className="relative"
      onMouseEnter={openMenu}
      onMouseLeave={closeMenu}
    >
      <button
        ref={triggerRef}
        onClick={toggleMenu}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleMenu();
          }
        }}
        aria-expanded={open}
        aria-haspopup="true"
        className="flex items-center gap-1 text-sm font-medium text-text hover:text-primary transition-colors py-2"
      >
        <Compass className="w-4 h-4" />
        Explore
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          role="menu"
          aria-label="Explore categories"
          onKeyDown={handleKeyDown}
          onMouseEnter={cancelClose}
          onMouseLeave={closeMenu}
          className="absolute top-full left-1/2 -translate-x-1/2 mt-0 w-[560px] bg-surface border border-border rounded-b-lg shadow-xl z-50 py-5 px-6 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
            <Compass className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold text-text">
              Browse Categories
            </span>
          </div>

          {categories.length === 0 ? (
            <p className="text-sm text-text-muted py-4 text-center">
              {loaded ? "No categories available yet." : "Loading..."}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-1">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/courses?category=${cat.slug}`}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-md text-sm text-text hover:bg-primary/5 hover:text-primary transition-colors group"
                >
                  <span className="font-medium">{cat.name}</span>
                  <span className="text-xs text-text-muted group-hover:text-primary/70">
                    {cat._count.courses} course
                    {cat._count.courses !== 1 ? "s" : ""}
                  </span>
                </Link>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-border">
            <Link
              href="/courses"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block text-center text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              View All Courses →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
