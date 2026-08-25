"use client";

import dynamic from "next/dynamic";

const EnrollButtonInner = dynamic(
  () => import("@/components/courses/enroll-button").then((m) => m.EnrollButton),
  { ssr: false }
);

export function EnrollButtonClient(props: { courseId: string; courseSlug: string; price: number }) {
  return <EnrollButtonInner {...props} />;
}
