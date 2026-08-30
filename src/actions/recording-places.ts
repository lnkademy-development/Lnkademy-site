"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can, hasRole } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { z } from "zod";

// ─── Session ────────────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Types ──────────────────────────────────────────────

export interface RecordingPlaceView {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  latitude: number | null;
  longitude: number | null;
  facilities: string | null;
  partnershipOffer: string | null;
  discountPercent: number | null;
  isActive: boolean;
  sortOrder: number;
}

export interface RecordingPlaceWithDistance extends RecordingPlaceView {
  distance: number | null;
  hasContacted: boolean;
  averageRating: number | null;
  feedbackCount: number;
}

export interface RecordingPlaceFeedbackView {
  id: string;
  userId: string;
  userName: string | null;
  rating: number;
  comment: string | null;
  createdAt: Date;
}

// ─── Feature Flag ───────────────────────────────────────

export async function isRecordingPlacesEnabled(): Promise<boolean> {
  return isFeatureEnabled("recording_places");
}

// ─── Haversine Distance ─────────────────────────────────

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ─── Admin: CRUD ────────────────────────────────────────

const placeSchema = z.object({
  name: z.string().min(1).max(200),
  address: z.string().min(1).max(500),
  phone: z.string().max(50).optional().nullable(),
  whatsapp: z.string().max(50).optional().nullable(),
  email: z.string().max(200).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  facilities: z.string().max(1000).optional().nullable(),
  partnershipOffer: z.string().max(1000).optional().nullable(),
  discountPercent: z.number().min(0).max(100).optional().nullable(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0),
});

export async function listRecordingPlaces(): Promise<RecordingPlaceView[]> {
  await requireAdminSession();
  const places = await db.recordingPlace.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return places.map((p) => ({
    id: p.id,
    name: p.name,
    address: p.address,
    phone: p.phone,
    whatsapp: p.whatsapp,
    email: p.email,
    latitude: p.latitude,
    longitude: p.longitude,
    facilities: p.facilities,
    partnershipOffer: p.partnershipOffer,
    discountPercent: p.discountPercent ? Number(p.discountPercent) : null,
    isActive: p.isActive,
    sortOrder: p.sortOrder,
  }));
}

export async function createRecordingPlace(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = placeSchema.parse(input);
    const place = await db.recordingPlace.create({ data });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.recordingPlace.create",
      targetType: "RecordingPlace",
      targetId: place.id,
      details: { name: place.name },
    });
    return { ok: true, id: place.id };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updateRecordingPlace(
  id: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = placeSchema.parse(input);
    const existing = await db.recordingPlace.findUnique({ where: { id } });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    await db.recordingPlace.update({ where: { id }, data });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.recordingPlace.update",
      targetType: "RecordingPlace",
      targetId: id,
      details: { name: data.name },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function setRecordingPlaceActive(
  id: string,
  isActive: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    await db.recordingPlace.update({ where: { id }, data: { isActive } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.recordingPlace.active",
      targetType: "RecordingPlace",
      targetId: id,
      details: { isActive },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function deleteRecordingPlace(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.recordingPlace.findUnique({ where: { id } });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    await db.recordingPlace.delete({ where: { id } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.recordingPlace.delete",
      targetType: "RecordingPlace",
      targetId: id,
      details: { name: existing.name },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Admin: CSV Import ──────────────────────────────────

export interface CsvPlaceRow {
  name: string;
  address: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  latitude?: number;
  longitude?: number;
  facilities?: string;
  partnershipOffer?: string;
  discountPercent?: number;
}

export async function importRecordingPlacesCsv(
  rows: CsvPlaceRow[],
): Promise<{ ok: true; imported: number } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);

    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: "NO_ROWS" };
    }

    if (rows.length > 500) {
      return { ok: false, error: "TOO_MANY_ROWS: Maximum 500 rows per import." };
    }

    // Get current max sortOrder
    const maxSort = await db.recordingPlace.aggregate({
      _max: { sortOrder: true },
    });
    let nextSort = (maxSort._max.sortOrder ?? 0) + 1;

    const toCreate: Array<{
      name: string;
      address: string;
      phone: string | null;
      whatsapp: string | null;
      email: string | null;
      latitude: number | null;
      longitude: number | null;
      facilities: string | null;
      partnershipOffer: string | null;
      discountPercent: number | null;
      sortOrder: number;
      isActive: boolean;
    }> = [];

    for (const row of rows) {
      if (!row.name?.trim() || !row.address?.trim()) continue;
      toCreate.push({
        name: row.name.trim(),
        address: row.address.trim(),
        phone: row.phone?.trim() || null,
        whatsapp: row.whatsapp?.trim() || null,
        email: row.email?.trim() || null,
        latitude: typeof row.latitude === "number" ? row.latitude : null,
        longitude: typeof row.longitude === "number" ? row.longitude : null,
        facilities: row.facilities?.trim() || null,
        partnershipOffer: row.partnershipOffer?.trim() || null,
        discountPercent: typeof row.discountPercent === "number" ? row.discountPercent : null,
        sortOrder: nextSort++,
        isActive: true,
      });
    }

    if (toCreate.length === 0) {
      return { ok: false, error: "NO_VALID_ROWS" };
    }

    const result = await db.recordingPlace.createMany({ data: toCreate });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.recordingPlace.import",
      targetType: "RecordingPlace",
      targetId: "bulk",
      details: { count: result.count },
    });

    return { ok: true, imported: result.count };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Instructor: Nearby Places ──────────────────────────

export async function getNearbyRecordingPlaces(
  userLat?: number,
  userLng?: number,
): Promise<RecordingPlaceWithDistance[]> {
  const { userId } = await requireInstructorSession();
  const enabled = await isRecordingPlacesEnabled();
  if (!enabled) return [];

  const places = await db.recordingPlace.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  // Get contacts for this user
  const contacts = await db.recordingPlaceContact.findMany({
    where: { userId },
    select: { recordingPlaceId: true },
  });
  const contactedIds = new Set(contacts.map((c) => c.recordingPlaceId));

  // Get feedback stats
  const feedbackStats = await db.recordingPlaceFeedback.groupBy({
    by: ["recordingPlaceId"],
    _avg: { rating: true },
    _count: { rating: true },
  });
  const statsMap = new Map(
    feedbackStats.map((s) => [s.recordingPlaceId, { avg: s._avg.rating, count: s._count.rating }]),
  );

  const result: RecordingPlaceWithDistance[] = places.map((p) => {
    let distance: number | null = null;
    if (userLat != null && userLng != null && p.latitude != null && p.longitude != null) {
      distance = haversineDistance(userLat, userLng, p.latitude, p.longitude);
    }
    const stats = statsMap.get(p.id);
    return {
      id: p.id,
      name: p.name,
      address: p.address,
      phone: p.phone,
      whatsapp: p.whatsapp,
      email: p.email,
      latitude: p.latitude,
      longitude: p.longitude,
      facilities: p.facilities,
      partnershipOffer: p.partnershipOffer,
      discountPercent: p.discountPercent ? Number(p.discountPercent) : null,
      isActive: p.isActive,
      sortOrder: p.sortOrder,
      distance,
      hasContacted: contactedIds.has(p.id),
      averageRating: stats?.avg ? Number(stats.avg) : null,
      feedbackCount: stats?.count ?? 0,
    };
  });

  // Sort by distance if provided, otherwise by sortOrder
  if (userLat != null && userLng != null) {
    result.sort((a, b) => {
      if (a.distance === null && b.distance === null) return a.sortOrder - b.sortOrder;
      if (a.distance === null) return 1;
      if (b.distance === null) return -1;
      return a.distance - b.distance;
    });
  }

  return result;
}

// ─── Instructor: Reveal Contact Info ────────────────────

export async function revealRecordingPlaceContact(
  placeId: string,
): Promise<{ ok: true; phone: string | null; whatsapp: string | null; email: string | null } | { ok: false; error: string }> {
  try {
    if (!(await isRecordingPlacesEnabled())) {
      return { ok: false, error: "FEATURE_DISABLED" };
    }
    const { userId } = await requireInstructorSession();
    await checkRateLimit(`hubServiceRequest:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const place = await db.recordingPlace.findUnique({ where: { id: placeId } });
    if (!place || !place.isActive) return { ok: false, error: "PLACE_NOT_FOUND" };

    // Create contact record (upsert to handle re-reveals)
    await db.recordingPlaceContact.upsert({
      where: { recordingPlaceId_userId: { recordingPlaceId: placeId, userId } },
      create: { recordingPlaceId: placeId, userId },
      update: {},
    });

    return {
      ok: true,
      phone: place.phone,
      whatsapp: place.whatsapp,
      email: place.email,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Instructor: Submit Feedback ────────────────────────

const feedbackSchema = z.object({
  placeId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
});

export async function submitRecordingPlaceFeedback(
  placeId: string,
  rating: number,
  comment?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!(await isRecordingPlacesEnabled())) {
      return { ok: false, error: "FEATURE_DISABLED" };
    }
    const { userId } = await requireInstructorSession();
    await checkRateLimit(`hubServiceRequest:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const parsed = feedbackSchema.parse({ placeId, rating, comment });

    const place = await db.recordingPlace.findUnique({ where: { id: placeId } });
    if (!place || !place.isActive) return { ok: false, error: "PLACE_NOT_FOUND" };

    // Must have contacted first
    const contact = await db.recordingPlaceContact.findUnique({
      where: { recordingPlaceId_userId: { recordingPlaceId: placeId, userId } },
    });
    if (!contact) {
      return { ok: false, error: "MUST_CONTACT_FIRST: You must reveal contact details before leaving feedback." };
    }

    // Upsert feedback (one per user per place)
    await db.recordingPlaceFeedback.upsert({
      where: { recordingPlaceId_userId: { recordingPlaceId: placeId, userId } },
      create: {
        recordingPlaceId: placeId,
        userId,
        rating: parsed.rating,
        comment: parsed.comment ?? null,
      },
      update: {
        rating: parsed.rating,
        comment: parsed.comment ?? null,
      },
    });

    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Instructor: Get Feedback for a Place ───────────────

export async function getRecordingPlaceFeedback(
  placeId: string,
): Promise<RecordingPlaceFeedbackView[]> {
  const { userId } = await requireInstructorSession();
  if (!(await isRecordingPlacesEnabled())) return [];
  const feedback = await db.recordingPlaceFeedback.findMany({
    where: { recordingPlaceId: placeId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      userId: true,
      rating: true,
      comment: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });
  return feedback.map((f) => ({
    id: f.id,
    userId: f.userId,
    userName: f.user.name,
    rating: f.rating,
    comment: f.comment,
    createdAt: f.createdAt,
  }));
}
