import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // A form for reporting a bug or a payment problem is not a search landing
  // page; it stays reachable but out of the index.
  return staticPageMetadata("reportProblem", locale, "/report-problem", { noindex: true });
}

export default function ReportProblemLayout({ children }: { children: React.ReactNode }) {
  return children;
}
