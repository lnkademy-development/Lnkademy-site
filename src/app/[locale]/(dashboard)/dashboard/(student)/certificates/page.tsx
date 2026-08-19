"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ArrowRight, Loader2, Layers } from "lucide-react";
import { getMyCertificates } from "@/actions/certificate";
import { getMyDiplomaCertificates } from "@/actions/diploma-certificates";
import { useTranslations } from "next-intl";

interface Certificate {
  id: string;
  verificationCode: string;
  issuedAt: Date;
  organizationName?: string | null;
  course: {
    title: string;
    slug: string;
    instructor: { name: string };
  };
}

interface DiplomaCertificate {
  id: string;
  verificationCode: string;
  issuedAt: Date;
  organizationName?: string | null;
  diploma: {
    title: string;
    slug: string;
    instructor: { name: string };
  };
}

type Item =
  | { kind: "course"; id: string; code: string; issuedAt: Date; title: string; slug: string; instructor: string; organizationName?: string | null }
  | { kind: "diploma"; id: string; code: string; issuedAt: Date; title: string; slug: string; instructor: string; organizationName?: string | null };

export default function CertificatesPage() {
  const t = useTranslations("dashboard.student");
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getMyCertificates().catch(() => [] as Certificate[]),
      getMyDiplomaCertificates().catch(() => [] as DiplomaCertificate[]),
    ])
      .then(([courseCerts, diplomaCerts]) => {
        const all: Item[] = [
          ...courseCerts.map((c) => ({
            kind: "course" as const,
            id: c.id,
            code: c.verificationCode,
            issuedAt: c.issuedAt,
            title: c.course.title,
            slug: c.course.slug,
            instructor: c.course.instructor.name,
            organizationName: c.organizationName,
          })),
          ...diplomaCerts.map((c) => ({
            kind: "diploma" as const,
            id: c.id,
            code: c.verificationCode,
            issuedAt: c.issuedAt,
            title: c.diploma.title,
            slug: c.diploma.slug,
            instructor: c.diploma.instructor.name,
            organizationName: c.organizationName,
          })),
        ].sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime());
        setItems(all);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Award className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("certificates")}</h1>
          <p className="text-sm text-text-muted">{t("yourEarnedCertificates")}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-16">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCertificatesYet")}</p>
          <p className="text-sm text-text-muted mt-1">
            {t("completeAllLessons")}
          </p>
          <Link href="/courses" className="text-sm text-primary hover:underline mt-3 inline-block">
            {t("browseCourses")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/verify/${item.code}`}
              className="flex items-center gap-4 p-4 bg-surface border border-border rounded-lg hover:bg-surface-muted transition-colors"
            >
              {item.kind === "diploma" ? (
                <Layers className="w-5 h-5 text-amber-700 flex-shrink-0" />
              ) : (
                <Award className="w-5 h-5 text-success flex-shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text truncate">
                  {item.title}
                </p>
                {item.organizationName && (
                  <p className="text-xs text-primary font-medium truncate">
                    {t("certifiedBy")} {item.organizationName}
                  </p>
                )}
                <p className="text-xs text-text-muted">
                  {item.kind === "diploma" ? t("diplomaLabel") : t("instructorLabel", { name: item.instructor })}{" "}
                  {item.kind === "course" && `— ${t("issued", { date: new Date(item.issuedAt).toLocaleDateString() })}`}
                </p>
              </div>
              {item.kind === "diploma" && (
                <span className="px-2 py-1 text-xs font-medium rounded-full bg-amber-100 text-amber-800">
                  {t("diplomaBadge")}
                </span>
              )}
              <span className="px-2 py-1 text-xs font-medium rounded-full bg-success/10 text-success">
                {t("verified")}
              </span>
              <ArrowRight className="w-4 h-4 text-text-muted flex-shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
