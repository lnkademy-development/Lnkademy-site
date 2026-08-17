import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";

interface CatalogOrderItem {
  id: string;
  type: "course" | "diploma";
  displayOrder: number | null;
}

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await getUserWithRoles(session.user.id);
    if (!user || !can(user, "admin.settings.edit")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { items } = body as { items: CatalogOrderItem[] };

    if (!Array.isArray(items)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // Update display order for courses and diplomas in parallel
    const updates = items.map((item) => {
      if (item.type === "course") {
        return db.course.update({
          where: { id: item.id },
          data: { displayOrder: item.displayOrder },
        });
      } else if (item.type === "diploma") {
        return db.diploma.update({
          where: { id: item.id },
          data: { displayOrder: item.displayOrder },
        });
      }
      return Promise.resolve();
    });

    await Promise.all(updates);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to update catalog order:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
