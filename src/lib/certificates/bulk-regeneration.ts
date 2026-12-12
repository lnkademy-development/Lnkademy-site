import { isSafeDbId } from "@/lib/certificates/security";

/** Hard HTTP boundary for one admin PDF-regeneration batch. */
export const MAX_REGENERATION_BATCH = 25;

export interface BulkRegenerationInput {
  courseCertificateIds?: unknown;
  diplomaCertificateIds?: unknown;
}

export interface ParsedBulkRegenerationInput {
  courseCertificateIds: string[];
  diplomaCertificateIds: string[];
}

function parseIdArray(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("INVALID_REQUEST: Invalid batch");

  return value.map((id) => {
    if (!isSafeDbId(id)) {
      throw new Error("INVALID_REQUEST: Invalid certificate id");
    }
    return id;
  });
}

/**
 * Validates the entire batch before any regeneration work starts. Duplicates
 * are rejected rather than silently regressed into extra PDF work, and the
 * combined course/diploma count is capped to prevent resource exhaustion.
 */
export function parseBulkRegenerationInput(
  body: unknown,
): ParsedBulkRegenerationInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("INVALID_REQUEST: Invalid batch");
  }

  const raw = body as Record<string, unknown>;
  const courseCertificateIds = parseIdArray(raw.courseCertificateIds);
  const diplomaCertificateIds = parseIdArray(raw.diplomaCertificateIds);
  const allIds = [...courseCertificateIds, ...diplomaCertificateIds];

  if (allIds.length === 0) {
    throw new Error("INVALID_REQUEST: Empty batch");
  }
  if (allIds.length > MAX_REGENERATION_BATCH) {
    throw new Error("BATCH_TOO_LARGE: Batch exceeds the maximum size");
  }
  if (new Set(allIds).size !== allIds.length) {
    throw new Error("DUPLICATE_ID: Duplicate certificate id");
  }

  return { courseCertificateIds, diplomaCertificateIds };
}
