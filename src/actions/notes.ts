"use server";

import { auth } from "@/lib/auth";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { requireEnrollment } from "@/actions/enrollment";

// ─── Types ──────────────────────────────────────────────

export interface CourseNoteView {
  id: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

const MAX_NOTE_LENGTH = 5000;

// ─── Read notes for a course (scoped to the signed-in student) ──

export async function getCourseNotes(courseId: string): Promise<CourseNoteView[]> {
  const { userId } = await requireEnrollment(courseId);

  return db.courseNote.findMany({
    where: { courseId, userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, content: true, createdAt: true, updatedAt: true },
  });
}

// ─── Create a note ──────────────────────────────────────

export async function addCourseNote(input: { courseId: string; content: string }): Promise<CourseNoteView> {
  const { userId } = await requireEnrollment(input.courseId);

  // Notes had no ceiling: a script could write them as fast as the database
  // would take them. Ten a minute is more than anyone types by hand.
  const { allowed } = await checkRateLimit(`note-write:${userId}`, RATE_LIMITS.FORM_SUBMIT);
  if (!allowed) throw new Error("RATE_LIMITED: You are saving notes too quickly. Please wait a moment.");

  const content = input.content.trim();
  if (!content) throw new Error("EMPTY_NOTE: Note cannot be empty");
  if (content.length > MAX_NOTE_LENGTH) throw new Error("NOTE_TOO_LONG: Note exceeds maximum length");

  return db.courseNote.create({
    data: { courseId: input.courseId, userId, content },
    select: { id: true, content: true, createdAt: true, updatedAt: true },
  });
}

// ─── Delete a note (owner only) ─────────────────────────

export async function deleteCourseNote(input: { noteId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const note = await db.courseNote.findUnique({
    where: { id: input.noteId },
    select: { userId: true },
  });
  if (!note) throw new Error("NOT_FOUND: Note not found");
  if (note.userId !== session.user.id) throw new Error("FORBIDDEN: Not your note");

  await db.courseNote.delete({ where: { id: input.noteId } });
  return { ok: true };
}
