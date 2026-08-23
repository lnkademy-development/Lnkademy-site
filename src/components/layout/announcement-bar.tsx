"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Link from "next/link";

interface BarSettings {
  enabled: boolean;
  text: string;
  link?: string;
  bgColor?: string;
  textColor?: string;
}

const DISMISS_KEY = "lnkademy_announcement_bar_dismissed";

function isBarDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function AnnouncementBar({ settings }: { settings: BarSettings }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (settings.enabled && settings.text && !isBarDismissed()) {
      setVisible(true);
    }
  }, [settings]);

  if (!visible) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const content = (
    <span className="font-medium">{settings.text}</span>
  );

  return (
    <div
      className="relative w-full px-4 py-2 text-center text-sm"
      style={{
        backgroundColor: settings.bgColor || "#f97316",
        color: settings.textColor || "#ffffff",
      }}
    >
      {settings.link ? (
        <Link href={settings.link} className="hover:underline">
          {content}
        </Link>
      ) : (
        content
      )}
      <button
        onClick={dismiss}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-black/10 transition-colors"
        aria-label="Dismiss"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
