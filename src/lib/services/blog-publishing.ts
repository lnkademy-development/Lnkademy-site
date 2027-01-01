import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";

/**
 * Blog publishing core.
 *
 * These are plain server-side helpers, not server actions. They used to live in
 * src/actions/blog.ts, where every export is callable from the browser — which
 * let a client publish any article and, through the linked committee task,
 * award volunteer points with an actor id of its choosing. The authorized entry
 * point is publishBlogArticle (requireBlogAdmin) in src/actions/blog.ts; the
 * peer-verification script imports from here directly.
 */

export async function notifyOnPublish(article: {
  id: string;
  slug: string;
  title: string;
  authorId: string | null;
  taskId: string | null;
}) {
  if (!article.authorId) return;
  await createNotification({
    userId: article.authorId,
    type: "blog_published",
    title: "Your article is live",
    body: `"${article.title}" has been published`,
    link: `/blog/${article.slug}`,
  });
}

export interface PublishArticleResult {
  id: string;
  slug: string;
  status: string;
  pointsAwarded: boolean;
}

export async function publishArticleCore(
  id: string,
  publish: boolean,
  actorUserId: string
): Promise<PublishArticleResult> {
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) throw new Error("NOT_FOUND: Article not found");

  const willPublish = publish && article.status !== "PUBLISHED";
  const updated = await db.blogArticle.update({
    where: { id },
    data: {
      status: publish ? "PUBLISHED" : "DRAFT",
      publishedAt: willPublish ? new Date() : article.publishedAt,
      updatedByUserId: actorUserId,
    },
  });

  let pointsAwarded = false;
  let finalAuthorId = article.authorId;
  if (willPublish) {
    const result = await applyTaskCompletionAward(
      { id: article.id, title: article.title, taskId: article.taskId, authorId: article.authorId },
      actorUserId
    );
    pointsAwarded = result.awarded;
    finalAuthorId = result.finalAuthorId;
  }

  await createAuditLog({
    actorUserId: actorUserId,
    action: publish ? "blog.article.publish" : "blog.article.unpublish",
    targetType: "BlogArticle",
    targetId: id,
    details: {
      slug: article.slug,
      status: updated.status,
      pointsAwarded,
    },
  });

  if (willPublish) {
    await notifyOnPublish({ ...updated, authorId: finalAuthorId });
  }

  return { id: updated.id, slug: updated.slug, status: updated.status, pointsAwarded };
}

export async function applyTaskCompletionAward(
  article: { id: string; title: string; taskId: string | null; authorId: string | null },
  actorUserId: string
): Promise<{ awarded: boolean; finalAuthorId: string | null }> {
  if (!article.taskId) return { awarded: false, finalAuthorId: article.authorId };

  const task = await db.task.findUnique({ where: { id: article.taskId } });
  if (!task || task.status === "DONE" || !task.assignedToUserId) {
    return { awarded: false, finalAuthorId: article.authorId };
  }

  const profile = await db.volunteerProfile.findUnique({
    where: { userId: task.assignedToUserId },
  });
  if (!profile) return { awarded: false, finalAuthorId: article.authorId };

  const effectiveAmount = task.pointValue;
  const newBalance = profile.pointsBalance + effectiveAmount;

  await db.$transaction([
    db.pointsLedgerEntry.create({
      data: {
        volunteerProfileId: profile.id,
        amount: effectiveAmount,
        balanceAfter: newBalance,
        type: "TASK_COMPLETION",
        taskId: task.id,
        awardedByUserId: actorUserId,
        reason: `Article "${article.title}" published`,
      },
    }),
    db.volunteerProfile.update({
      where: { id: profile.id },
      data: { pointsBalance: newBalance },
    }),
    db.task.update({
      where: { id: task.id },
      data: { status: "DONE", completedAt: new Date() },
    }),
  ]);

  let finalAuthorId = article.authorId;
  if (!finalAuthorId) {
    await db.blogArticle.update({
      where: { id: article.id },
      data: { authorId: task.assignedToUserId, updatedByUserId: actorUserId },
    });
    finalAuthorId = task.assignedToUserId;
  }

  return { awarded: true, finalAuthorId };
}
