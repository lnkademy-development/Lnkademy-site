"use server";

import { z } from "zod";
import { clientKeyFromHeaders } from "@/lib/api/client-key";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  dynamicFormSchema,
  dynamicFormFieldSchema,
  buildFormAnswerSchema,
} from "@/lib/validations/dynamic-forms";
import type {
  DynamicFormField,
  DynamicFormInput,
} from "@/lib/validations/dynamic-forms";
import { findRouteConflict, normalizeFormPath } from "@/lib/dynamic-form-paths";

// ─── Shared helpers ─────────────────────────────────────

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.sitePages.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

function parseFields(raw: unknown): DynamicFormField[] {
  const parsed = z.array(dynamicFormFieldSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

async function assertPathAvailable(path: string, excludeId?: string) {
  const conflict = await findRouteConflict(path);
  if (conflict) {
    throw new Error(
      `PATH_TAKEN: A real application route already exists at "${conflict}". Choose a different path.`
    );
  }
  const existing = await db.dynamicForm.findUnique({ where: { path } });
  if (existing && existing.id !== excludeId) {
    throw new Error("PATH_TAKEN: Another form already uses this path");
  }
}

// ─── Public reads ───────────────────────────────────────

export interface PublishedDynamicForm {
  id: string;
  title: string;
  description: string;
  fields: DynamicFormField[];
}

export async function getPublishedFormByPath(
  formPath: string
): Promise<PublishedDynamicForm | null> {
  const path = normalizeFormPath(formPath);
  if (!path) return null;
  const form = await db.dynamicForm.findUnique({ where: { path } });
  if (!form || form.status !== "PUBLISHED") return null;
  return {
    id: form.id,
    title: form.title,
    description: form.description,
    fields: parseFields(form.fields),
  };
}

export async function getPublishedFormById(
  id: string
): Promise<PublishedDynamicForm | null> {
  if (!id) return null;
  const form = await db.dynamicForm.findUnique({ where: { id } });
  if (!form || form.status !== "PUBLISHED") return null;
  return {
    id: form.id,
    title: form.title,
    description: form.description,
    fields: parseFields(form.fields),
  };
}

// ─── Admin: Form CRUD ───────────────────────────────────

export interface DynamicFormAdminListItem {
  id: string;
  title: string;
  description: string;
  path: string;
  status: string;
  publishedAt: Date | null;
  updatedAt: Date;
  responseCount: number;
}

export async function listDynamicForms(): Promise<DynamicFormAdminListItem[]> {
  await requireAdminSession();
  const forms = await db.dynamicForm.findMany({
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { responses: true } } },
  });
  return forms.map((form) => ({
    id: form.id,
    title: form.title,
    description: form.description,
    path: form.path,
    status: form.status,
    publishedAt: form.publishedAt,
    updatedAt: form.updatedAt,
    responseCount: form._count.responses,
  }));
}

export interface DynamicFormAdminDetail extends DynamicFormAdminListItem {
  fields: DynamicFormField[];
}

export async function getDynamicForm(id: string): Promise<DynamicFormAdminDetail | null> {
  await requireAdminSession();
  if (!id) return null;
  const form = await db.dynamicForm.findUnique({
    where: { id },
    include: { _count: { select: { responses: true } } },
  });
  if (!form) return null;
  return {
    id: form.id,
    title: form.title,
    description: form.description,
    path: form.path,
    status: form.status,
    publishedAt: form.publishedAt,
    updatedAt: form.updatedAt,
    responseCount: form._count.responses,
    fields: parseFields(form.fields),
  };
}

export async function createDynamicForm(input: DynamicFormInput) {
  const { userId } = await requireAdminSession();
  const parsed = dynamicFormSchema.parse({ ...input, path: normalizeFormPath(input.path) });

  const { allowed } = await checkRateLimit(`dynamic-forms:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await assertPathAvailable(parsed.path);

  const created = await db.dynamicForm.create({
    data: {
      title: parsed.title,
      description: parsed.description ?? "",
      path: parsed.path,
      fields: parsed.fields as unknown as object,
      status: parsed.status,
      publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: parsed.status === "PUBLISHED" ? "form.publish" : "form.create",
    targetType: "DynamicForm",
    targetId: created.id,
    details: { path: parsed.path, fieldCount: parsed.fields.length, status: parsed.status },
  });

  return { id: created.id, path: created.path };
}

export async function updateDynamicForm(id: string, input: DynamicFormInput) {
  const { userId } = await requireAdminSession();
  const parsed = dynamicFormSchema.parse({ ...input, path: normalizeFormPath(input.path) });

  const existing = await db.dynamicForm.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Form not found");

  const { allowed } = await checkRateLimit(`dynamic-forms:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await assertPathAvailable(parsed.path, id);

  const statusChanged = existing.status !== parsed.status;
  const updated = await db.dynamicForm.update({
    where: { id },
    data: {
      title: parsed.title,
      description: parsed.description ?? "",
      path: parsed.path,
      fields: parsed.fields as unknown as object,
      status: parsed.status,
      publishedAt:
        parsed.status === "PUBLISHED" && !existing.publishedAt ? new Date() : existing.publishedAt,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: statusChanged
      ? parsed.status === "PUBLISHED"
        ? "form.publish"
        : "form.unpublish"
      : "form.update",
    targetType: "DynamicForm",
    targetId: updated.id,
    details: {
      path: parsed.path,
      fieldCount: parsed.fields.length,
      status: parsed.status,
      statusChanged,
    },
  });

  return { id: updated.id, path: updated.path, status: updated.status };
}

export async function deleteDynamicForm(id: string) {
  const { userId } = await requireAdminSession();
  if (!id) throw new Error("INVALID_ID: Form id required");

  const existing = await db.dynamicForm.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Form not found");

  await db.dynamicFormResponse.deleteMany({ where: { formId: id } });
  await db.dynamicForm.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "form.delete",
    targetType: "DynamicForm",
    targetId: id,
    details: { path: existing.path },
  });

  return { id };
}

// ─── Public: Submit ─────────────────────────────────────

export type SubmitFormResult = { ok: true; id: string };

export async function submitFormResponse(
  formPath: string,
  answers: Record<string, unknown>
): Promise<SubmitFormResult> {
  const form = await getPublishedFormByPath(formPath);
  if (!form) throw new Error("NOT_FOUND: Form not found or not published");

  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  // A signed-in sender is identified by their account; a signed-out one by the
  // client. The old "anon" bucket made one visitor able to exhaust a public
  // form for everybody.
  const subject = session?.user?.id ?? `client:${clientKeyFromHeaders(requestHeaders)}`;
  const { allowed } = await checkRateLimit(
    `form-submit:${form.id}:${subject}`,
    RATE_LIMITS.FORM_SUBMIT
  );
  if (!allowed) throw new Error("RATE_LIMITED: Too many submissions. Please wait.");
  const bySubject = await checkRateLimit(
    `form-submit-address:${form.id}:${subject}`,
    RATE_LIMITS.FORM_SUBMIT_ADDRESS
  );
  if (!bySubject.allowed) throw new Error("RATE_LIMITED: Too many submissions. Please wait.");

  const answerSchema = buildFormAnswerSchema(form.fields);
  const parsed = answerSchema.safeParse(answers);
  if (!parsed.success) {
    throw new Error(
      `VALIDATION_FAILED: ${parsed.error.issues.map((i) => i.message).join(", ")}`
    );
  }

  const created = await db.dynamicFormResponse.create({
    data: {
      formId: form.id,
      answers: parsed.data as unknown as object,
    },
  });

  return { ok: true, id: created.id };
}

// ─── Admin: Responses ───────────────────────────────────

export interface DynamicFormResponseRow {
  id: string;
  submittedAt: Date;
  answers: Record<string, unknown>;
}

export interface DynamicFormResponseList {
  rows: DynamicFormResponseRow[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listFormResponses(
  formId: string,
  options: { page?: number; pageSize?: number } = {}
): Promise<DynamicFormResponseList> {
  await requireAdminSession();
  const form = await db.dynamicForm.findUnique({ where: { id: formId } });
  if (!form) throw new Error("NOT_FOUND: Form not found");

  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const [rows, total] = await Promise.all([
    db.dynamicFormResponse.findMany({
      where: { formId },
      orderBy: { submittedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.dynamicFormResponse.count({ where: { formId } }),
  ]);

  return {
    rows: rows.map((r) => ({
      id: r.id,
      submittedAt: r.submittedAt,
      answers: r.answers as Record<string, unknown>,
    })),
    total,
    page,
    pageSize,
  };
}

// ─── Admin: Exports ─────────────────────────────────────

function csvCell(value: unknown): string {
  let s: string;
  if (value == null) {
    s = "";
  } else if (Array.isArray(value)) {
    s = value.join("; ");
  } else if (typeof value === "object") {
    const obj = value as { name?: unknown; url?: unknown };
    s = obj.name != null ? String(obj.name) : JSON.stringify(value);
  } else {
    s = String(value);
  }
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface CsvExport {
  csv: string;
  filename: string;
  contentType: string;
}

export async function exportFormResponsesCsv(formId: string): Promise<CsvExport> {
  await requireAdminSession();
  const form = await db.dynamicForm.findUnique({ where: { id: formId } });
  if (!form) throw new Error("NOT_FOUND: Form not found");

  const fields = parseFields(form.fields);
  const responses = await db.dynamicFormResponse.findMany({
    where: { formId },
    orderBy: { submittedAt: "asc" },
  });

  const header = [
    ...fields.map((f) => f.label),
    "Submitted At",
  ];

  const rows = responses.map((r) => {
    const answers = r.answers as Record<string, unknown>;
    return [
      ...fields.map((f) => csvCell(answers[f.id])),
      csvCell(r.submittedAt.toISOString()),
    ];
  });

  const csv = [
    header.map((h) => csvCell(h)).join(","),
    ...rows.map((row) => row.join(",")),
  ].join("\n");

  const safeName = form.path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-");
  return {
    csv,
    filename: `${safeName}-responses.csv`,
    contentType: "text/csv; charset=utf-8",
  };
}

export interface PdfExport {
  data: string;
  filename: string;
  contentType: string;
}

export async function exportFormResponsesPdf(formId: string): Promise<PdfExport> {
  await requireAdminSession();
  const form = await db.dynamicForm.findUnique({ where: { id: formId } });
  if (!form) throw new Error("NOT_FOUND: Form not found");

  const fields = parseFields(form.fields);
  const responses = await db.dynamicFormResponse.findMany({
    where: { formId },
    orderBy: { submittedAt: "asc" },
  });

  const { createPdfDocument, addHeader, addTable } = await import("@/lib/pdf/reports");

  const doc = createPdfDocument("landscape");
  const startY = addHeader(doc, `Responses: ${form.title}`);

  const headers = [...fields.map((f) => f.label), "Submitted At"];
  const rows = responses.map((r) => {
    const answers = r.answers as Record<string, unknown>;
    return [
      ...fields.map((f) => {
        const v = answers[f.id];
        if (v == null) return "";
        if (Array.isArray(v)) return v.join("; ");
        if (typeof v === "object") {
          const name = (v as { name?: unknown }).name;
          return name != null ? String(name) : "";
        }
        return String(v);
      }),
      r.submittedAt.toISOString(),
    ];
  });

  addTable(doc, headers, rows, startY, { alternatingRows: true });
  doc.setPage(1);

  const buffer = Buffer.from(doc.output("arraybuffer"));
  const safeName = form.path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-");
  return {
    data: buffer.toString("base64"),
    filename: `${safeName}-responses.pdf`,
    contentType: "application/pdf",
  };
}
