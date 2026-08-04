"use client";

import { useMemo } from "react";
import { buildCustomHtmlSrcDoc } from "@/lib/sanitize/custom-html";

interface CustomHtmlSandboxProps {
  html: string;
  css: string;
  height: number;
  title?: string;
  className?: string;
  origin?: string;
}

export function CustomHtmlSandbox({ html, css, height, title, className, origin }: CustomHtmlSandboxProps) {
  const resolvedOrigin = useMemo(() => {
    if (origin) return origin;
    if (typeof window !== "undefined") return window.location.origin;
    return "";
  }, [origin]);

  const srcDoc = useMemo(
    () => buildCustomHtmlSrcDoc(html, css, resolvedOrigin),
    [html, css, resolvedOrigin],
  );

  return (
    <iframe
      title={title ?? "Custom content"}
      sandbox=""
      srcDoc={srcDoc}
      referrerPolicy="no-referrer"
      className={`block w-full border-0 bg-transparent ${className ?? ""}`}
      style={{ height: `${height}px`, minHeight: `${height}px` }}
    />
  );
}
