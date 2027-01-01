import { notFound } from "next/navigation";
import Link from "next/link";
import { Award, BookOpen, Calendar, ChevronRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";
import { getStudentProfile } from "@/actions/profile";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { ProfileActions } from "@/components/profile/profile-actions";
import { allowPublicRead } from "@/lib/public-read-limit";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

interface StudentPageProps {
  params: Promise<{ locale: string; username: string }>;
}

export async function generateMetadata(props: StudentPageProps): Promise<Metadata> {
  const { locale, username } = await props.params;
  if (!(await allowPublicRead("profile"))) {
    return buildPageMetadata({ locale, path: `/u/${username}`, title: "Too many requests", noindex: true });
  }
  const data = await getStudentProfile(username);

  if (!data) {
    return buildPageMetadata({ locale, path: `/u/${username}`, title: "Profile not found", noindex: true });
  }

  const certCount = data.certificates.length;
  const certStr = certCount > 0 ? ` — ${certCount} verified certificate${certCount !== 1 ? "s" : ""}` : "";

  return buildPageMetadata({
    locale,
    path: `/u/${data.user.username}`,
    title: data.user.name,
    description: `${data.user.name}'s public profile on LNKADEMY${certStr}.`,
    image: data.user.avatarUrl ?? null,
    type: "profile",
  });
}

export default async function StudentProfilePage(props: StudentPageProps) {
  const { username } = await props.params;
  if (!(await allowPublicRead("profile"))) {
    return (
      <div data-public-read-limit="profile" className="min-h-screen bg-surface-alt flex items-center justify-center p-4">
        <div className="bg-surface border border-border rounded-xl p-8 max-w-md w-full text-center">
          <h1 className="text-xl font-bold text-text mb-2">Too many requests</h1>
          <p className="text-text-muted">This page is being requested too often from your connection. Please wait a minute and try again.</p>
        </div>
      </div>
    );
  }
  const data = await getStudentProfile(username);

  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const isOwner = session?.user?.id === data.user.id;

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <div className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-3xl font-bold text-white shrink-0">
              {data.user.avatarUrl ? (
                <img
                  src={data.user.avatarUrl}
                  alt={data.user.name}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                data.user.name.charAt(0)
              )}
            </div>

            <div className="flex-1">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold">{data.user.name}</h1>
                <p className="text-white/70 text-sm mt-1">@{data.user.username}</p>
                <div className="flex items-center gap-1.5 mt-2 text-sm text-white/60">
                  <Calendar className="w-4 h-4" />
                  <span>Member since {new Date(data.user.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long" })}</span>
                </div>
              </div>
              <div className="mt-4">
                <ProfileActions
                  isOwner={isOwner}
                  profileUrl={`/u/${data.user.username}`}
                  profileType="student"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Bio */}
        {data.profile.bio && (
          <section className="bg-surface rounded-xl border border-border p-6 mb-8">
            <h2 className="text-xl font-bold text-text mb-4">About</h2>
            <p className="text-text-muted leading-relaxed whitespace-pre-line">{data.profile.bio}</p>
          </section>
        )}

        {/* Certificates */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-text">
              Verified Certificates
              <span className="text-sm font-normal text-text-muted ml-2">
                ({data.certificates.length})
              </span>
            </h2>
          </div>

          {data.certificates.length > 0 ? (
            <div className="space-y-4">
              {data.certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="bg-surface rounded-xl border border-border p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="w-12 h-12 rounded-xl bg-success/15 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6 text-success" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-text line-clamp-1">
                      {cert.kind === "course"
                        ? cert.title
                        : cert.kind === "hub"
                          ? cert.title
                          : cert.title}
                    </p>
                    <p className="text-sm text-text-muted mt-0.5">
                      {cert.kind === "course"
                        ? `Course completion · by ${cert.detail}`
                        : cert.kind === "volunteer"
                          ? `Volunteer service · ${cert.detail}`
                          : "Instructor program completion"}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-xs text-text-muted">
                      <span>
                        Issued {new Date(cert.issuedAt).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </span>
                      <span className="text-border">|</span>
                      <Link
                        href={`/verify/${cert.verificationCode}`}
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        Verify
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                  <div className="text-xs font-mono text-text-muted bg-surface-muted px-3 py-1.5 rounded-lg shrink-0">
                    {cert.verificationCode}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-surface rounded-xl border border-border p-12 text-center">
              <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-4" />
              <p className="text-text-muted mb-1">No certificates yet.</p>
              <p className="text-sm text-text-muted">Complete a course to earn your first certificate.</p>
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-light transition-colors"
              >
                Browse Courses
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
