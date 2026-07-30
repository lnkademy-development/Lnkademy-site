"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, ArrowRight, Loader2 } from "lucide-react";
import { getMyCertificates } from "@/actions/certificate";
import { useTranslations } from "next-intl";

interface Certificate {
  id: string;
  verificationCode: string;
  issuedAt: Date;
  course: {
    title: string;
    slug: string;
    instructor: { name: string };
  };
}

export default function CertificatesPage() {
  const t = useTranslations("dashboard.student");
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyCertificates()
      .then(setCertificates)
      .catch(() => setCertificates([]))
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

      {certificates.length === 0 ? (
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
          {certificates.map((cert) => (
            <Link
              key={cert.id}
              href={`/verify/${cert.verificationCode}`}
              className="flex items-center gap-4 p-4 bg-surface border border-border rounded-lg hover:bg-surface-muted transition-colors"
            >
              <Award className="w-5 h-5 text-success flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text truncate">
                  {cert.course.title}
                </p>
                <p className="text-xs text-text-muted">
                  {t("instructorLabel", { name: cert.course.instructor.name })} — {t("issued", { date: new Date(cert.issuedAt).toLocaleDateString() })}
                </p>
              </div>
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
