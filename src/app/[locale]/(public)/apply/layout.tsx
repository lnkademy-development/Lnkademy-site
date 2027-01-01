import type { Metadata } from "next";

/**
 * Application forms for instructors, affiliates and providers. They are reached
 * from the site, not from search, and robots.txt already keeps /apply/ out; this
 * keeps the head honest for the share case too.
 */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Apply to LNKADEMY",
    description: "Apply to teach, refer students or provide services on LNKADEMY.",
    robots: { index: false, follow: false },
  };
}

export default function ApplyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
