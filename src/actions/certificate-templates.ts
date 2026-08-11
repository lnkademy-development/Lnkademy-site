"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { certificateTemplateSchema } from "@/lib/validations/certificates";
import type { CertificateTemplateInput } from "@/lib/validations/certificates";

async function requireTemplateAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "certificate.template.manage"))
    throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

export async function listCertificateTemplates() {
  await requireTemplateAdminSession();

  const templates = await db.certificateTemplate.findMany({
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { updatedAt: "desc" }],
    include: {
      _count: {
        select: {
          certificates: true,
          volunteerCertificates: true,
          hubCertificates: true,
          diplomaCertificates: true,
        },
      },
    },
  });

  return templates.map((t) => ({
    id: t.id,
    type: t.type,
    name: t.name,
    isActive: t.isActive,
    isDefault: t.isDefault,
    organizationName: t.organizationName,
    title: t.title,
    accentColor: t.accentColor,
    fontFamily: t.fontFamily,
    updatedAt: t.updatedAt,
    issuedCount:
      t._count.certificates +
      t._count.volunteerCertificates +
      t._count.hubCertificates +
      t._count.diplomaCertificates,
  }));
}

export async function getCertificateTemplate(id: string) {
  await requireTemplateAdminSession();

  const template = await db.certificateTemplate.findUnique({ where: { id } });
  if (!template) throw new Error("NOT_FOUND: Template not found");
  return template;
}

async function applyDefaultFlag(
  userId: string,
  type: CertificateTemplateInput["type"],
  excludeId?: string,
) {
  await db.certificateTemplate.updateMany({
    where: { type, isDefault: true, ...(excludeId ? { NOT: { id: excludeId } } : {}) },
    data: { isDefault: false },
  });
}

export async function createCertificateTemplate(input: CertificateTemplateInput) {
  const { userId } = await requireTemplateAdminSession();
  const parsed = certificateTemplateSchema.parse(input);

  const existing = await db.certificateTemplate.findUnique({ where: { name: parsed.name } });
  if (existing) throw new Error("CONFLICT: A template with this name already exists");

  if (parsed.isDefault) {
    await applyDefaultFlag(userId, parsed.type);
  }

  const template = await db.certificateTemplate.create({
    data: {
      ...parsed,
      message: parsed.message ?? null,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.template.create",
    targetType: "CertificateTemplate",
    targetId: template.id,
    details: { type: template.type, name: template.name, isDefault: template.isDefault },
  });

  return template;
}

export async function updateCertificateTemplate(id: string, input: Partial<CertificateTemplateInput>) {
  const { userId } = await requireTemplateAdminSession();
  const template = await db.certificateTemplate.findUnique({ where: { id } });
  if (!template) throw new Error("NOT_FOUND: Template not found");

  const parsed = certificateTemplateSchema.partial().parse(input);

  if (parsed.name && parsed.name !== template.name) {
    const existing = await db.certificateTemplate.findUnique({ where: { name: parsed.name } });
    if (existing) throw new Error("CONFLICT: A template with this name already exists");
  }

  const nextDefault = parsed.isDefault ?? template.isDefault;
  if (nextDefault) {
    await applyDefaultFlag(userId, template.type, id);
  }

  const updated = await db.certificateTemplate.update({
    where: { id },
    data: {
      ...(parsed.type !== undefined ? { type: parsed.type } : {}),
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.isActive !== undefined ? { isActive: parsed.isActive } : {}),
      ...(parsed.organizationName !== undefined ? { organizationName: parsed.organizationName } : {}),
      ...(parsed.title !== undefined ? { title: parsed.title } : {}),
      ...(parsed.recipientLabel !== undefined ? { recipientLabel: parsed.recipientLabel } : {}),
      ...(parsed.achievementLabel !== undefined ? { achievementLabel: parsed.achievementLabel } : {}),
      ...(parsed.message !== undefined ? { message: parsed.message ?? null } : {}),
      ...(parsed.accentColor !== undefined ? { accentColor: parsed.accentColor } : {}),
      ...(parsed.fontFamily !== undefined ? { fontFamily: parsed.fontFamily } : {}),
      ...(parsed.isDefault !== undefined ? { isDefault: parsed.isDefault } : {}),
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.template.update",
    targetType: "CertificateTemplate",
    targetId: updated.id,
    details: { type: updated.type, name: updated.name, changes: parsed },
  });

  return updated;
}

export async function setCertificateTemplateActive(id: string, isActive: boolean) {
  const { userId } = await requireTemplateAdminSession();
  const template = await db.certificateTemplate.findUnique({ where: { id } });
  if (!template) throw new Error("NOT_FOUND: Template not found");

  const updated = await db.certificateTemplate.update({
    where: { id },
    data: { isActive, updatedByUserId: userId },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.template.toggle",
    targetType: "CertificateTemplate",
    targetId: id,
    details: { name: updated.name, isActive },
  });

  return updated;
}

export async function deleteCertificateTemplate(id: string) {
  const { userId } = await requireTemplateAdminSession();
  const template = await db.certificateTemplate.findUnique({ where: { id } });
  if (!template) throw new Error("NOT_FOUND: Template not found");

  await db.certificateTemplate.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "certificate.template.delete",
    targetType: "CertificateTemplate",
    targetId: id,
    details: { type: template.type, name: template.name },
  });

  return { deleted: true };
}
