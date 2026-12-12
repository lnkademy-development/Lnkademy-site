"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  courseOrderSchema,
  updateProfileSchema,
  uploadAvatarSchema,
} from "@/lib/validations/profile";
import {
  toPublicProfileLayout,
  type PublicProfileLayout,
} from "@/lib/validations/profile-layout";
import { createAuditLog } from "@/lib/services/audit";
import { getInstructorBadgeStanding, type InstructorBadgeStanding } from "@/lib/services/badges";

export interface InstructorProfileData {
  user: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    createdAt: Date;
  };
  profile: {
    bio: string;
    experience: string | null;
    domains: string[];
    socialLinks: Record<string, string>;
    verified: boolean;
    organization: { id: string; name: string; slug: string; logoUrl: string | null } | null;
  };
  layout: PublicProfileLayout;
  stats: {
    totalStudents: number;
    publishedCourses: number;
    averageRating: number;
    yearsActive: number;
  };
  badgeStanding: InstructorBadgeStanding;
  courses: {
    id: string;
    title: string;
    slug: string;
    description: string;
    price: number | null;
    level: string;
    language: string;
    thumbnailUrl: string | null;
    enrolledCount: number;
    averageRating: number;
    publishedAt: Date | null;
    category: { id: string; name: string; slug: string };
  }[];
}

export async function getInstructorProfile(instructorId: string): Promise<InstructorProfileData> {
  const user = await db.user.findUnique({
    where: { id: instructorId },
    select: {
      id: true,
      name: true,
      username: true,
      avatarUrl: true,
      createdAt: true,
      instructorProfile: {
        select: {
          bio: true,
          experience: true,
          domains: true,
          socialLinks: true,
          verified: true,
          themeConfig: true,
          courseOrder: true,
          organization: {
            select: { id: true, name: true, slug: true, logoUrl: true },
          },
        },
      },
    },
  });

  if (!user || !user.instructorProfile) {
    notFound();
  }

  // Verify the user actually has an active INSTRUCTOR role
  const hasInstructorRole = await db.roleAssignment.findFirst({
    where: {
      userId: instructorId,
      role: "INSTRUCTOR",
      revokedAt: null,
    },
  });

  if (!hasInstructorRole) {
    notFound();
  }

  // Compute stats from live data (not denormalized fields)
  const [publishedCourses, enrollmentStats, ratingStats, badgeStanding] = await Promise.all([
    db.course.findMany({
      where: {
        instructorId,
        status: "PUBLISHED",
      },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        price: true,
        level: true,
        language: true,
        thumbnailUrl: true,
        enrolledCount: true,
        averageRating: true,
        publishedAt: true,
        category: { select: { id: true, name: true, slug: true } },
      },
    }),
    db.enrollment.aggregate({
      where: {
        course: {
          instructorId,
          status: "PUBLISHED",
        },
      },
      _count: true,
    }),
    db.course.aggregate({
      where: {
        instructorId,
        status: "PUBLISHED",
        averageRating: { gt: 0 },
      },
      _avg: { averageRating: true },
    }),
    getInstructorBadgeStanding(instructorId),
  ]);

  const now = new Date();
  const yearsActive = Math.max(
    1,
    Math.floor(
      (now.getTime() - user.createdAt.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
    )
  );

  const socialLinks = user.instructorProfile.socialLinks as Record<string, string>;

  return {
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    profile: {
      bio: user.instructorProfile.bio,
      experience: user.instructorProfile.experience,
      domains: user.instructorProfile.domains,
      socialLinks,
      verified: user.instructorProfile.verified,
      organization: user.instructorProfile.organization ?? null,
    },
    layout: toPublicProfileLayout(user.instructorProfile.themeConfig),
    stats: {
      totalStudents: enrollmentStats._count,
      publishedCourses: publishedCourses.length,
      averageRating: ratingStats._avg.averageRating ?? 0,
      yearsActive,
    },
    badgeStanding,
    courses: (() => {
      const mapped = publishedCourses.map((c) => ({
        ...c,
        price: c.price != null ? Number(c.price) : null,
        level: c.level,
        language: c.language,
      }));

      const courseOrder = user.instructorProfile.courseOrder as string[] | null;
      if (Array.isArray(courseOrder) && courseOrder.length > 0) {
        const byId = new Map(mapped.map((c) => [c.id, c]));
        const ordered = courseOrder
          .map((id) => byId.get(id))
          .filter((c): c is (typeof mapped)[number] => Boolean(c));
        const remaining = mapped.filter((c) => !courseOrder.includes(c.id));
        return [...ordered, ...remaining];
      }

      return mapped;
    })(),
  };
}

export interface StudentProfileData {
  user: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    createdAt: Date;
  };
  profile: {
    bio: string;
  };
  certificates: {
    id: string;
    verificationCode: string;
    issuedAt: Date;
    kind: "course" | "volunteer" | "hub";
    title: string;
    detail: string | null;
  }[];
}

export async function getStudentProfile(username: string): Promise<StudentProfileData> {
  const user = await db.user.findUnique({
    where: { username },
    select: {
      id: true,
      name: true,
      username: true,
      avatarUrl: true,
      createdAt: true,
      publicProfile: {
        select: {
          bio: true,
          visible: true,
        },
      },
    },
  });

  if (!user || !user.publicProfile || !user.publicProfile.visible) {
    notFound();
  }

  // Fetch verified certificates: course completion, volunteer service, and
  // Instructor Hub program completion — all verifiable at /verify/[code].
  const [courseCerts, volunteerCerts, hubCerts] = await Promise.all([
    db.certificate.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        verificationCode: true,
        issuedAt: true,
        course: { select: { title: true, slug: true, instructor: { select: { name: true } } } },
      },
    }),
    db.volunteerCertificate.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        verificationCode: true,
        issuedAt: true,
        title: true,
        committee: { select: { name: true } },
      },
    }),
    db.hubCertificate.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: "desc" },
      select: {
        id: true,
        verificationCode: true,
        issuedAt: true,
        program: { select: { title: true } },
      },
    }),
  ]);

  const certificates: StudentProfileData["certificates"] = [
    ...courseCerts.map((c) => ({
      id: c.id,
      verificationCode: c.verificationCode,
      issuedAt: c.issuedAt,
      kind: "course" as const,
      title: c.course.title,
      detail: c.course.instructor.name,
    })),
    ...volunteerCerts.map((c) => ({
      id: c.id,
      verificationCode: c.verificationCode,
      issuedAt: c.issuedAt,
      kind: "volunteer" as const,
      title: c.title,
      detail: c.committee.name,
    })),
    ...hubCerts.map((c) => ({
      id: c.id,
      verificationCode: c.verificationCode,
      issuedAt: c.issuedAt,
      kind: "hub" as const,
      title: c.program.title,
      detail: null,
    })),
  ].sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime());

  return {
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
    },
    profile: {
      bio: user.publicProfile.bio,
    },
    certificates,
  };
}

// ─── Profile Edit Actions ──────────────────────────────

export interface MyProfileData {
  user: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  };
  publicProfile: {
    bio: string;
    visible: boolean;
  } | null;
  instructorProfile: {
    bio: string;
    experience: string | null;
    domains: string[];
    socialLinks: Record<string, string>;
  } | null;
}

export async function getMyProfile(profileType?: "student" | "instructor"): Promise<MyProfileData | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      username: true,
      avatarUrl: true,
      publicProfile: {
        select: {
          bio: true,
          visible: true,
        },
      },
      instructorProfile: {
        select: {
          bio: true,
          experience: true,
          domains: true,
          socialLinks: true,
        },
      },
    },
  });

  if (!user) return null;

  return {
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      avatarUrl: user.avatarUrl,
    },
    publicProfile: profileType === "instructor" ? null : user.publicProfile,
    instructorProfile: profileType === "student" ? null
      : user.instructorProfile
        ? {
            bio: user.instructorProfile.bio,
            experience: user.instructorProfile.experience,
            domains: user.instructorProfile.domains,
            socialLinks: user.instructorProfile.socialLinks as Record<string, string>,
          }
        : null,
  };
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, "").replace(/[<>]/g, "");
}

export async function updateMyProfile(formData: {
  profileType?: "student" | "instructor";
  name?: string;
  bio?: string;
  visible?: boolean;
  experience?: string | null;
  domains?: string[];
  socialLinks?: Record<string, string>;
}): Promise<{ success: boolean; error?: string }> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    return { success: false, error: "Not authenticated" };
  }

  // Server Actions are directly callable with arbitrary payloads. Legacy or
  // hostile clients may still send a target/user id; never use it to select
  // the profile to update. Reject any supplied id that is not the session id.
  const suppliedUserIds: unknown[] = [
    (formData as { targetUserId?: unknown }).targetUserId,
    (formData as { userId?: unknown }).userId,
  ];
  if (
    suppliedUserIds.some(
      (id) => id !== undefined && id !== session.user.id
    )
  ) {
    return { success: false, error: "Not authorized to edit this profile" };
  }

  const sessionUserId = session.user.id;

  const sanitized: typeof formData = {
    ...formData,
    name: formData.name ? stripHtml(formData.name) : undefined,
    bio: formData.bio ? stripHtml(formData.bio) : undefined,
    experience: formData.experience != null ? stripHtml(formData.experience) : formData.experience,
    domains: formData.domains?.map(stripHtml),
    socialLinks: formData.socialLinks
      ? Object.fromEntries(
          Object.entries(formData.socialLinks)
            .filter(([, v]) => v != null && v.trim() !== "")
            .map(([k, v]) => [k, stripHtml(v.trim())]),
        )
      : undefined,
  };

  const parsed = updateProfileSchema.safeParse(sanitized);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const data = parsed.data;

  try {
    const targetUser = await db.user.findUnique({
      where: { id: sessionUserId },
      select: { id: true, name: true },
    });

    if (!targetUser) {
      return { success: false, error: "User not found" };
    }

    const updateData: { name?: string } = {};
    if (data.name !== undefined) updateData.name = data.name;

    if (Object.keys(updateData).length > 0) {
      await db.user.update({ where: { id: sessionUserId }, data: updateData });
    }

    const instructorProfile = await db.instructorProfile.findUnique({
      where: { userId: sessionUserId },
    });

    const publicProfile = await db.publicProfile.findUnique({
      where: { userId: sessionUserId },
    });

    const instructorUpdate: {
      bio?: string;
      experience?: string | null;
      domains?: string[];
      socialLinks?: Record<string, string>;
    } = {};
    if (data.bio !== undefined) instructorUpdate.bio = data.bio;
    if (data.experience !== undefined) instructorUpdate.experience = data.experience;
    if (data.domains !== undefined) instructorUpdate.domains = data.domains;
    if (data.socialLinks !== undefined) instructorUpdate.socialLinks = data.socialLinks;

    const publicUpdate: { bio?: string; visible?: boolean } = {};
    if (data.bio !== undefined) publicUpdate.bio = data.bio;
    if (data.visible !== undefined) publicUpdate.visible = data.visible;

    if (data.profileType === "instructor") {
      if (instructorProfile && Object.keys(instructorUpdate).length > 0) {
        await db.instructorProfile.update({
          where: { userId: sessionUserId },
          data: instructorUpdate,
        });
      }
    } else if (data.profileType === "student") {
      if (publicProfile && Object.keys(publicUpdate).length > 0) {
        await db.publicProfile.update({
          where: { userId: sessionUserId },
          data: publicUpdate,
        });
      } else if (!publicProfile && (data.bio !== undefined || data.visible !== undefined)) {
        await db.publicProfile.create({
          data: {
            userId: sessionUserId,
            bio: data.bio ?? "",
            visible: data.visible ?? true,
          },
        });
      }
    } else if (instructorProfile) {
      if (Object.keys(instructorUpdate).length > 0) {
        await db.instructorProfile.update({
          where: { userId: sessionUserId },
          data: instructorUpdate,
        });
      }
    } else {
      if (publicProfile && Object.keys(publicUpdate).length > 0) {
        await db.publicProfile.update({
          where: { userId: sessionUserId },
          data: publicUpdate,
        });
      } else if (data.bio !== undefined || data.visible !== undefined) {
        await db.publicProfile.create({
          data: {
            userId: sessionUserId,
            bio: data.bio ?? "",
            visible: data.visible ?? true,
          },
        });
      }
    }

    await createAuditLog({
      actorUserId: sessionUserId,
      action: "profile.update",
      targetType: "User",
      targetId: sessionUserId,
      details: { fields: Object.keys(data) },
    });

    return { success: true };
  } catch (error) {
    console.error("Profile update error:", error);
    return { success: false, error: "Failed to update profile" };
  }
}

export async function updateMyAvatar(formData: {
  data: string;
  contentType: string;
}): Promise<{ success: boolean; avatarUrl?: string; error?: string }> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user?.id) {
    return { success: false, error: "Not authenticated" };
  }

  const parsed = uploadAvatarSchema.safeParse(formData);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { data: base64Data, contentType } = parsed.data;

  const maxBytes = 5 * 1024 * 1024;
  const rawBytes = Buffer.from(base64Data, "base64").length;
  if (rawBytes > maxBytes) {
    return { success: false, error: "Avatar must be 5MB or less" };
  }

  try {
    const ext = contentType.split("/")[1] ?? "jpg";
    const key = `avatars/${session.user.id}-${Date.now()}.${ext}`;
    const buffer = Buffer.from(base64Data, "base64");

    const { storage } = await import("@/lib/storage");
    await storage.upload(key, buffer, contentType);

    const avatarUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;

    await db.user.update({
      where: { id: session.user.id },
      data: { avatarUrl },
    });

    await createAuditLog({
      actorUserId: session.user.id,
      action: "profile.avatar.update",
      targetType: "User",
      targetId: session.user.id,
      details: { key },
    });

    return { success: true, avatarUrl };
  } catch (error) {
    console.error("Avatar upload error:", error);
    return { success: false, error: "Failed to upload avatar" };
  }
}

export async function saveCourseOrder(courseOrder: string[]): Promise<{ success: boolean; error?: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { success: false, error: "Not authenticated" };

  const instructorId = session.user.id;

  const [profile, instructorRole] = await Promise.all([
    db.instructorProfile.findUnique({
      where: { userId: instructorId },
      select: { id: true },
    }),
    db.roleAssignment.findFirst({
      where: { userId: instructorId, role: "INSTRUCTOR", revokedAt: null },
      select: { id: true },
    }),
  ]);
  if (!instructorRole) return { success: false, error: "Instructor access required" };
  if (!profile) return { success: false, error: "Instructor profile not found" };

  const parsed = courseOrderSchema.safeParse(courseOrder);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid course order",
    };
  }

  const requestedIds = parsed.data;

  try {
    // Validate every submitted ID before writing. A single unexpected or
    // foreign ID rejects the whole request, so no partial order is persisted.
    const ownedCourses = await db.course.findMany({
      where: {
        instructorId,
        status: "PUBLISHED",
        id: { in: requestedIds },
      },
      select: { id: true },
    });
    const ownedIds = new Set(ownedCourses.map((course) => course.id));

    if (!requestedIds.every((id) => ownedIds.has(id))) {
      return { success: false, error: "Invalid course order" };
    }

    await db.instructorProfile.update({
      where: { id: profile.id },
      data: { courseOrder: requestedIds },
    });

    await createAuditLog({
      actorUserId: instructorId,
      action: "profile.courseOrder.update",
      targetType: "InstructorProfile",
      targetId: profile.id,
      details: { courseOrder: requestedIds },
    });

    return { success: true };
  } catch (error) {
    console.error("Course order save error:", error);
    return { success: false, error: "Failed to save course order" };
  }
}
