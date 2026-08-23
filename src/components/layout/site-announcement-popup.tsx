"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Link from "next/link";

interface Announcement {
  id: string;
  title: string;
  body: string;
  buttonLabel: string | null;
  buttonLink: string | null;
}

const STORAGE_KEY_PREFIX = "lnkademy_announcement_dismissed_";

function isDismissed(id: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(STORAGE_KEY_PREFIX + id) === "1";
  } catch {
    return false;
  }
}

function markDismissed(id: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY_PREFIX + id, "1");
  } catch {
    // ignore
  }
}

export function SiteAnnouncementPopup({
  announcements,
}: {
  announcements: Announcement[];
}) {
  const [current, setCurrent] = useState<Announcement | null>(null);

  useEffect(() => {
    const next = announcements.find((a) => !isDismissed(a.id));
    if (next) setCurrent(next);
  }, [announcements]);

  if (!current) return null;

  const dismiss = () => {
    markDismissed(current.id);
    setCurrent(null);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative bg-surface border border-border rounded-2xl shadow-2xl max-w-md w-full mx-4 p-6 animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={dismiss}
          className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-surface-muted text-text-muted hover:text-text transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 className="text-lg font-bold text-text pr-8 mb-2">
          {current.title}
        </h3>
        <p className="text-sm text-text-muted whitespace-pre-wrap mb-5">
          {current.body}
        </p>

        <div className="flex items-center gap-3">
          {current.buttonLabel && current.buttonLink && (
            <Link
              href={current.buttonLink}
              onClick={dismiss}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              {current.buttonLabel}
            </Link>
          )}
          <button
            onClick={dismiss}
            className="px-4 py-2 bg-surface-muted text-text-muted rounded-lg text-sm font-medium hover:bg-surface-muted/80 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
