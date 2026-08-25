"use client";

import dynamic from "next/dynamic";

const DiplomaBuyCardInner = dynamic(
  () => import("@/components/diplomas/diploma-buy-card").then((m) => m.DiplomaBuyCard),
  { ssr: false }
);

export function DiplomaBuyCardClient(props: {
  diplomaId: string;
  diplomaSlug: string;
  price: number;
  ownedCredit: number;
  componentCount: number;
  ownedComponentCount: number;
  alreadyEnrolled: boolean;
  firstCourseSlug: string | null;
}) {
  return <DiplomaBuyCardInner {...props} />;
}
