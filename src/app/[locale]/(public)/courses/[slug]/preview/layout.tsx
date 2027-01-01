import type { Metadata } from "next";

/** The preview player is a marketing surface, not a landing page: keep it out of the index. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: "Course preview", robots: { index: false, follow: false } };
}

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return children;
}
