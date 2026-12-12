import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";

export interface PublishArticleResult {
  id: string;
  slug: string;
  status: string;
  pointsAwarded: boolean;
}

async function notifyArticlePublished(article: {
  id: string;
  slug: string;
  title: string;
  authorId: string | null;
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

/**
 * Trusted core for publishing/unpublishing an article. This module is outside
 * "use server" so it cannot be invoked as a Server Action; callers must supply
 * an actor id they already derived from a session.
 */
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
    const result = await applyTaskCompletionAward(article.id, actorUserId);
    pointsAwarded = result.awarded;
    finalAuthorId = result.finalAuthorId;
  }

  await createAuditLog({
    actorUserId,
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
    await notifyArticlePublished({ ...updated, authorId: finalAuthorId });
  }

  return { id: updated.id, slug: updated.slug, status: updated.status, pointsAwarded };
}

/**
 * Completes the committee task linked to an article and awards the assignee
 * points on first publish. The article fields are re-read from the database so
 * a caller cannot supply a different task, title, or author.
 */
export async function applyTaskCompletionAward(
  articleId: string,
  actorUserId: string
): Promise<{ awarded: boolean; finalAuthorId: string | null }> {
  const article = await db.blogArticle.findUnique({
    where: { id: articleId },
    select: { id: true, title: true, taskId: true, authorId: true },
  });
  if (!article || !article.taskId) {
    return { awarded: false, finalAuthorId: article?.authorId ?? null };
  }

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

/** Trusted core for featuring/unfeaturing an article. */
export async function toggleFeaturedCore(
  id: string,
  featured: boolean,
  actorUserId: string
) {
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) throw new Error("NOT_FOUND: Article not found");

  const updated = await db.blogArticle.update({
    where: { id },
    data: { featured, updatedByUserId: actorUserId },
  });

  if (featured && article.authorId) {
    await createNotification({
      userId: article.authorId,
      type: "blog_featured",
      title: "Your article was featured",
      body: `"${article.title}" is now featured on the blog`,
      link: `/blog/${article.slug}`,
    });
  }

  await createAuditLog({
    actorUserId,
    action: "blog.article.feature",
    targetType: "BlogArticle",
    targetId: id,
    details: { slug: article.slug, featured },
  });

  return { id: updated.id, featured: updated.featured };
}
