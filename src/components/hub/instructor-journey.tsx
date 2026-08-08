"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  Loader2,
  MapPin,
  Puzzle,
  Route,
  Star,
  UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { getMyInstructorJourney } from "@/actions/instructor-journey";
import type { InstructorJourney } from "@/lib/services/instructor-journey";

const KIND_ICONS: Record<string, { icon: typeof Route; className: string }> = {
  joined: { icon: UserPlus, className: "bg-primary/10 text-primary" },
  trackAssigned: { icon: MapPin, className: "bg-accent/10 text-accent" },
  programCompleted: { icon: Compass, className: "bg-success/10 text-success" },
  lessonCompleted: { icon: BookOpen, className: "bg-success/10 text-success" },
  coursePublished: { icon: GraduationCap, className: "bg-primary/10 text-primary" },
  badgeEarned: { icon: Award, className: "bg-warning/10 text-warning" },
  serviceRequested: { icon: Puzzle, className: "bg-accent/10 text-accent" },
  serviceCompleted: { icon: Puzzle, className: "bg-success/10 text-success" },
  reviewReceived: { icon: Star, className: "bg-warning/10 text-warning" },
  studentCertified: { icon: CheckCircle2, className: "bg-success/10 text-success" },
};

export function InstructorJourneyTimeline() {
  const t = useTranslations("dashboard.instructor");
  const [journey, setJourney] = useState<InstructorJourney | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyInstructorJourney()
      .then(setJourney)
      .catch((e) => setError(String(e)));
  }, []);

  if (error) return null;

  if (!journey) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const summary = [
    { label: t("journeyBadges", { count: journey.summary.badges }), value: journey.summary.badges },
    { label: t("journeyPrograms", { count: journey.summary.programsCompleted }), value: journey.summary.programsCompleted },
    { label: t("journeyCourses", { count: journey.summary.coursesPublished }), value: journey.summary.coursesPublished },
    { label: t("journeyServices", { count: journey.summary.serviceRequests }), value: journey.summary.serviceRequests },
    { label: t("journeyReviews", { count: journey.summary.reviewsReceived }), value: journey.summary.reviewsReceived },
    { label: t("journeyCertified", { count: journey.summary.studentsCertified }), value: journey.summary.studentsCertified },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-6">
        {summary.map((s) => (
          <div key={s.label} className="rounded-lg bg-surface-alt border border-border p-3 text-center">
            <p className="text-xl font-bold text-text">{s.value}</p>
            <p className="text-[11px] text-text-muted mt-0.5 leading-tight">{s.label}</p>
          </div>
        ))}
      </div>

      {journey.milestones.length === 0 ? (
        <div className="text-center py-10">
          <Route className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-muted">{t("journeyEmpty")}</p>
        </div>
      ) : (
        <ol className="relative border-l border-border ml-4 space-y-5">
          {journey.milestones.map((m) => {
            const cfg = KIND_ICONS[m.kind] ?? { icon: Route, className: "bg-surface-muted text-text-muted" };
            const Icon = cfg.icon;
            return (
              <li key={m.id} className="ml-6">
                <span
                  className={`absolute -left-[21px] w-9 h-9 rounded-full flex items-center justify-center border border-border ${cfg.className}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <p className="text-xs text-text-muted">{new Date(m.date).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}</p>
                <p className="text-sm font-semibold text-text mt-0.5">{m.title}</p>
                <p className="text-xs text-text-muted mt-0.5">{m.description}</p>
                {m.href && (
                  <Link href={m.href} className="text-xs text-primary hover:underline mt-1 inline-block">
                    {t("viewDetails")} →
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
