"use client";

import dynamic from "next/dynamic";

const HeaderInner = dynamic(
  () => import("@/components/layout/header").then((m) => m.Header),
  {
    ssr: false,
    loading: () => <header className="h-16 border-b border-border bg-surface" />,
  }
);

export function HeaderClient() {
  return <HeaderInner />;
}
