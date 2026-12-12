"use server";

import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { storage } from "@/lib/storage";
import { createAuditLog } from "@/lib/services/audit";
import {
  saveProfileLayoutSchema,
  DEFAULT_PROFILE_THEME,
  DEFAULT_NAVBAR,
  DEFAULT_SECTIONS,
  sanitizeCtaUrl,
  type ProfileSection,
  type ProfileTheme,
  type ProfileNavbar,
  type HeroData,
} from "@/lib/validations/profile-layout";
import {
  sanitizeCustomHtml,
  sanitizeCss,
  CUSTOM_HTML_DEFAULT_HEIGHT,
} from "@/lib/sanitize/custom-html";

export interface ProfileLayoutConfig {
  userId: string;
  sections: ProfileSection[];
  theme: ProfileTheme;
  navbar: ProfileNavbar;
}

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "course.create")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

function parseLayoutConfig(raw: unknown, userId?: string): ProfileLayoutConfig {
  if (!raw || typeof raw !== "object") {
    return {
      userId: userId ?? "",
      sections: DEFAULT_SECTIONS,
      theme: DEFAULT_PROFILE_THEME,
      navbar: DEFAULT_NAVBAR,
    };
  }
  const obj = raw as Record<string, unknown>;
  const sections = Array.isArray(obj.sections)
    ? (obj.sections as ProfileSection[]).filter((s) => s && typeof s.type === "string")
    : DEFAULT_SECTIONS;
  const theme =
    obj.theme && typeof obj.theme === "object"
      ? { ...DEFAULT_PROFILE_THEME, ...(obj.theme as Partial<ProfileTheme>) }
      : DEFAULT_PROFILE_THEME;
  const navbar =
    obj.navbar && typeof obj.navbar === "object"
      ? {
          ...DEFAULT_NAVBAR,
          ...(obj.navbar as Partial<ProfileNavbar>),
          items: Array.isArray((obj.navbar as Partial<ProfileNavbar>).items)
            ? ((obj.navbar as Partial<ProfileNavbar>).items as ProfileNavbar["items"])
            : [],
        }
      : DEFAULT_NAVBAR;
  return { userId: userId ?? "", sections, theme, navbar };
}

export async function getMyProfileLayout(): Promise<ProfileLayoutConfig> {
  const { userId } = await requireInstructorSession();
  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { userId: true, themeConfig: true },
  });
  if (!profile) throw new Error("NOT_FOUND: Instructor profile not found");
  return parseLayoutConfig(profile.themeConfig, profile.userId);
}

export async function getProfileLayout(instructorId: string): Promise<ProfileLayoutConfig> {
  const { userId } = await requireInstructorSession();
  if (instructorId !== userId) throw new Error("FORBIDDEN: Not authorized to view this layout");

  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { userId: true, themeConfig: true },
  });
  if (!profile) throw new Error("NOT_FOUND: Instructor profile not found");
  return parseLayoutConfig(profile.themeConfig, profile.userId);
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, "").replace(/[<>]/g, "");
}

function sanitizeSection(s: ProfileSection): ProfileSection {
  return {
    ...s,
    title: stripHtml(s.title),
    data: s.data
      ? (() => {
          if (s.type === "hero") {
            const d = s.data as HeroData;
            return {
              type: "hero" as const,
              headline: d.headline !== undefined ? stripHtml(d.headline) : undefined,
              tagline: d.tagline !== undefined ? stripHtml(d.tagline) : undefined,
              ctaLabel: d.ctaLabel !== undefined ? stripHtml(d.ctaLabel) : undefined,
              ctaTarget: d.ctaTarget,
              ctaUrl: d.ctaTarget === "custom" ? sanitizeCtaUrl(d.ctaUrl) : undefined,
              background: d.background,
              layout: d.layout,
            };
          }
          if (s.type === "testimonials") {
            const d = s.data as { type: "testimonials"; items: { quote: string; author: string; role?: string }[] };
            return { ...d, items: d.items.map((it) => ({ ...it, quote: stripHtml(it.quote), author: stripHtml(it.author), role: it.role ? stripHtml(it.role) : undefined })) };
          }
          if (s.type === "faq") {
            const d = s.data as { type: "faq"; items: { question: string; answer: string }[] };
            return { ...d, items: d.items.map((it) => ({ question: stripHtml(it.question), answer: stripHtml(it.answer) })) };
          }
          if (s.type === "why_learn") {
            const d = s.data as { type: "why_learn"; heading: string; points: string[] };
            return { ...d, heading: stripHtml(d.heading), points: d.points.map(stripHtml) };
          }
          if (s.type === "custom_html") {
            const d = s.data as { type: "custom_html"; html: string; css: string; height?: number };
            return {
              type: "custom_html" as const,
              html: sanitizeCustomHtml(d.html),
              css: sanitizeCss(d.css),
              height: d.height ?? CUSTOM_HTML_DEFAULT_HEIGHT,
            };
          }
          if (s.type === "workshops") {
            const d = s.data as { items: { title: string; description?: string; link?: string }[] };
            return {
              type: "workshops" as const,
              items: d.items.map((it) => ({
                title: stripHtml(it.title),
                description: it.description ? stripHtml(it.description) : "",
                link: it.link ? sanitizeCtaUrl(it.link) : "",
              })),
            };
          }
          if (s.type === "featured") {
            const d = s.data as { items: { title: string; description?: string; url?: string }[] };
            return {
              type: "featured" as const,
              items: d.items.map((it) => ({
                title: stripHtml(it.title),
                description: it.description ? stripHtml(it.description) : "",
                url: it.url ? sanitizeCtaUrl(it.url) : "",
              })),
            };
          }
          if (s.type === "experience") {
            const d = s.data as { items: { title: string; organization?: string; period?: string; description?: string }[] };
            return {
              type: "experience" as const,
              items: d.items.map((it) => ({
                title: stripHtml(it.title),
                organization: it.organization ? stripHtml(it.organization) : "",
                period: it.period ? stripHtml(it.period) : "",
                description: it.description ? stripHtml(it.description) : "",
              })),
            };
          }
          if (s.type === "education") {
            const d = s.data as { items: { degree: string; school?: string; period?: string; description?: string }[] };
            return {
              type: "education" as const,
              items: d.items.map((it) => ({
                degree: stripHtml(it.degree),
                school: it.school ? stripHtml(it.school) : "",
                period: it.period ? stripHtml(it.period) : "",
                description: it.description ? stripHtml(it.description) : "",
              })),
            };
          }
          if (s.type === "skills") {
            const d = s.data as { items: { name: string; level: number }[] };
            return {
              type: "skills" as const,
              items: d.items.map((it) => ({
                name: stripHtml(it.name),
                level: Math.min(100, Math.max(0, Math.round(Number(it.level) || 0))),
              })),
            };
          }
          if (s.type === "cta") {
            const d = s.data as { heading?: string; text?: string; label?: string; url?: string };
            return {
              type: "cta" as const,
              heading: d.heading ? stripHtml(d.heading) : "",
              text: d.text ? stripHtml(d.text) : "",
              label: d.label ? stripHtml(d.label) : "",
              url: d.url ? sanitizeCtaUrl(d.url) : "",
            };
          }
          if (s.type === "custom_text") {
            const d = s.data as { text: string };
            return { type: "custom_text" as const, text: stripHtml(d.text ?? "") };
          }
          if (s.type === "custom_media") {
            const d = s.data as { mediaUrl: string; caption?: string };
            const mediaUrl = String(d.mediaUrl ?? "").trim().replace(/[<>"']/g, "");
            return {
              type: "custom_media" as const,
              mediaUrl:
                mediaUrl.startsWith("/api/storage/signed") || /^https?:\/\//i.test(mediaUrl) ? mediaUrl : "",
              caption: d.caption ? stripHtml(d.caption) : "",
            };
          }
          return s.data;
        })()
      : undefined,
  };
}

export async function saveProfileLayout(
  sections: ProfileSection[],
  theme: ProfileTheme,
  navbar: ProfileNavbar,
): Promise<ProfileLayoutConfig> {
  const { userId } = await requireInstructorSession();
  const sanitizedSections = sections.map(sanitizeSection);
  const sanitizedNavbar = {
    enabled: Boolean(navbar.enabled),
    items: (navbar.items ?? [])
      .filter((it) => it && typeof it.label === "string" && typeof it.sectionId === "string")
      .slice(0, 8)
      .map((it) => ({
        id: String(it.id || "").slice(0, 64),
        label: stripHtml(String(it.label)).slice(0, 60),
        sectionId: String(it.sectionId).slice(0, 128),
      })),
  };
  const parsed = saveProfileLayoutSchema.parse({
    sections: sanitizedSections,
    theme,
    navbar: sanitizedNavbar,
  });

  const existing = await db.instructorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!existing) throw new Error("NOT_FOUND: Instructor profile not found");

  const config = { sections: parsed.sections, theme: parsed.theme, navbar: parsed.navbar };

  await db.instructorProfile.update({
    where: { userId },
    data: { themeConfig: config as unknown as Prisma.InputJsonValue },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "profile.layout.update",
    targetType: "InstructorProfile",
    targetId: existing.id,
    details: { sectionCount: parsed.sections.length },
  });

  return { userId, ...config };
}

export async function uploadProfileImage(
  dataBase64: string,
  contentType: string,
  imageType: "banner" | "logo",
): Promise<string> {
  const { userId } = await requireInstructorSession();

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(contentType)) {
    throw new Error("VALIDATION: Only JPEG, PNG, and WebP images are allowed");
  }

  const buffer = Buffer.from(dataBase64, "base64");
  const maxSize = 5 * 1024 * 1024;
  if (buffer.length > maxSize) {
    throw new Error("VALIDATION: Image must be under 5MB");
  }

  const ext = contentType.split("/")[1] ?? "jpg";
  const key = `profiles/${userId}/${imageType}.${ext}`;
  await storage.upload(key, buffer, contentType);

  const url = `/api/storage/signed?key=${encodeURIComponent(key)}`;

  const existing = await db.instructorProfile.findUnique({
    where: { userId },
    select: { themeConfig: true },
  });
  const parsed = parseLayoutConfig(existing?.themeConfig, userId);
  if (imageType === "banner") {
    parsed.theme.bannerImageUrl = url;
    parsed.theme.bannerStyle = "image";
  } else {
    parsed.theme.logoUrl = url;
  }

  await db.instructorProfile.update({
    where: { userId },
    data: {
      themeConfig: {
        sections: parsed.sections,
        theme: parsed.theme,
        navbar: parsed.navbar,
      } as unknown as Prisma.InputJsonValue,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "profile.image.upload",
    targetType: "InstructorProfile",
    targetId: userId,
    details: { imageType, key },
  });

  return url;
}
