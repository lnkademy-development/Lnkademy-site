import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getUserWithRoles, hasRole, can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";

/**
 * Session-gated download for library resources. Increments the item's
 * download counter exactly once per request, then hands off to the file
 * (signed storage URL) or external link.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const user = await getUserWithRoles(session.user.id);
  if (
    !user ||
    (!hasRole(user, "INSTRUCTOR") && !can(user, "instructor.hub.manage"))
  ) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const item = await db.resourceLibraryItem.findFirst({
    where: { id, isActive: true },
    select: { fileUrl: true, externalUrl: true },
  });
  if (!item) {
    return new NextResponse("Not found", { status: 404 });
  }

  const target = item.fileUrl ?? item.externalUrl;
  if (!target) {
    return new NextResponse("Resource has no file", { status: 409 });
  }

  await db.resourceLibraryItem.update({
    where: { id },
    data: { downloadCount: { increment: 1 } },
  });

  await createAuditLog({
    actorUserId: session.user.id,
    action: "hub.resources.item.download",
    targetType: "ResourceLibraryItem",
    targetId: id,
    details: { viaFile: Boolean(item.fileUrl) },
  });

  const destination =
    target.startsWith("http://") || target.startsWith("https://")
      ? target
      : new URL(target, req.url).toString();
  return NextResponse.redirect(destination, 307);
}
