"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Download, ExternalLink, Loader2 } from "lucide-react";

interface HubCertificate {
  id: string;
  verificationCode: string;
  issuedAt: Date;
  pdfUrl: string | null;
  program: { id: string; slug: string; title: string; track: string };
}

export default function InstructorCertificatesPage() {
  const [certificates, setCertificates] = useState<HubCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { getMyHubCertificates } = await import("@/actions/hub-certificates");
        setCertificates(await getMyHubCertificates());
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Award className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Program Certificates</h1>
          <p className="text-sm text-text-muted">
            Certificates earned for completing Instructor Hub programs
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : certificates.length === 0 ? (
        <div className="text-center py-20 bg-surface border border-border rounded-lg">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted mb-4">
            No program certificates yet. Complete an Instructor Hub program to earn one.
          </p>
          <Link
            href="/dashboard/instructor/hub"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            Browse Programs
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {certificates.map((cert) => (
            <div key={cert.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-text">{cert.program.title}</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Track: {cert.program.track} · Issued{" "}
                      {new Date(cert.issuedAt).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                    <p className="font-mono text-xs text-text-muted mt-1">
                      {cert.verificationCode}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {cert.pdfUrl && (
                    <a
                      href={cert.pdfUrl}
                      download
                      className="inline-flex items-center gap-2 px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
                    >
                      <Download className="w-4 h-4" />
                      PDF
                    </a>
                  )}
                  <Link
                    href={`/verify/${cert.verificationCode}`}
                    className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm font-medium text-text hover:bg-surface-muted"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Verify
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
