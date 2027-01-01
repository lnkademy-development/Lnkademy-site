import { NextRequest, NextResponse } from "next/server";
import { declaredBodyTooLarge, payloadTooLarge } from "@/lib/api/body-limit";
import { apiErrorResponse } from "@/lib/api/errors";
import { clientKey } from "@/lib/api/client-key";
import path from "node:path";
import { storage } from "@/lib/storage";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getPublishedFormByPath } from "@/actions/dynamic-forms";
import { FORM_UPLOAD_EXTENSIONS } from "@/lib/validations/dynamic-forms";

export const runtime = "nodejs";

/**
 * Multipart upload for dynamic form file fields. Serves the URL used by the
 * public form renderer; the stored key is scoped under form-files/<formId> so
 * answers can only reference this endpoint. Server-authoritative limits come
 * from the published form's file field config, not the client.
 */

/** Nothing a public form may send should approach this. */
const FORM_UPLOAD_CEILING_BYTES = 25 * 1024 * 1024;
export async function POST(req: NextRequest) {
  try {
  if (declaredBodyTooLarge(req, FORM_UPLOAD_CEILING_BYTES)) return payloadTooLarge(FORM_UPLOAD_CEILING_BYTES);
    const formData = await req.formData();
    const formPathRaw = formData.get("formPath");
    const file = formData.get("file");

    if (typeof formPathRaw !== "string" || !(file instanceof File)) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const form = await getPublishedFormByPath(formPathRaw);
    if (!form) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    const fileField = form.fields.find((f) => f.type === "file");
    if (!fileField) {
      return NextResponse.json({ error: "NO_FILE_FIELD" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const allowedExts = fileField.accept as readonly string[];
    if (
      !allowedExts.includes(ext) ||
      !(FORM_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)
    ) {
      return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
    }

    const maxBytes = (fileField.maxSizeMb ?? 10) * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json({ error: "FILE_TOO_LARGE" }, { status: 413 });
    }

    // Per client, not per form: keying on the form alone let one visitor burn
    // the budget for every other visitor of that form.
    const { allowed } = await checkRateLimit(
      `form-upload:${clientKey(req)}:${form.id}`,
      RATE_LIMITS.FORM_SUBMIT,
    );
    if (!allowed) {
      return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });
    }

    const key = `form-files/${form.id}/${crypto.randomUUID()}${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await storage.upload(key, buffer, file.type || "application/octet-stream");

    return NextResponse.json({
      url: `/api/storage/signed?key=${encodeURIComponent(key)}`,
      name: file.name,
      size: file.size,
    });
  } catch (error) {
    console.error("[forms/upload] failed:", error);
    return apiErrorResponse(error, "forms/upload");
  }
}
