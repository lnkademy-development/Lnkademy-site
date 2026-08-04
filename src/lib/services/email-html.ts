import type { SitePageBlock } from "@/lib/validations/site-pages";

// ─── Email HTML builder (Prompt 11) ─────────────────────
// Renders the safe 5-type content blocks into a self-contained HTML email.
// All text is escaped; images/links are the only URL-bearing blocks and are
// constrained by the shared validation schema.

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderBlock(block: SitePageBlock): string {
  switch (block.type) {
    case "heading":
      return `<h2 style="margin:0 0 16px;font-family:inherit;font-size:22px;font-weight:700;color:#111827;line-height:1.3;">${escapeHtml(block.text)}</h2>`;

    case "paragraph":
      return `<p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#4b5563;white-space:pre-wrap;">${escapeHtml(block.text)}</p>`;

    case "image":
      return (
        `<figure style="margin:0 0 16px;">` +
        `<img src="${escapeHtml(block.url)}" alt="${escapeHtml(block.alt ?? "")}" style="max-width:100%;height:auto;border-radius:12px;border:1px solid #e5e7eb;" />` +
        (block.caption
          ? `<figcaption style="margin-top:8px;font-size:13px;text-align:center;color:#6b7280;">${escapeHtml(block.caption)}</figcaption>`
          : "") +
        `</figure>`
      );

    case "list":
      return (
        `<ul style="margin:0 0 16px;padding-left:20px;">` +
        block.items
          .map(
            (item) =>
              `<li style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#4b5563;">${escapeHtml(item)}</li>`
          )
          .join("") +
        `</ul>`
      );

    case "cta":
      return (
        `<div style="margin:0 0 16px;">` +
        `<a href="${escapeHtml(block.href)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#7c3aed;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(block.label)}</a>` +
        `</div>`
      );

    default:
      return "";
  }
}

export function renderEmailHtml(subject: string, blocks: SitePageBlock[]): string {
  const body = blocks.map(renderBlock).join("");
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1.0" />` +
    `<title>${escapeHtml(subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:#f9fafb;">` +
    `<div style="max-width:600px;margin:0 auto;padding:24px 16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;">` +
    `<tr><td style="padding:32px;">` +
    `<h1 style="margin:0 0 24px;font-size:24px;font-weight:700;color:#111827;">${escapeHtml(subject)}</h1>` +
    body +
    `</td></tr>` +
    `</table>` +
    `<p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;">LNKADEMY</p>` +
    `</div></body></html>`
  );
}

// ─── Advertising email-blast HTML (Prompt 12) ────────────
// Renders a sponsored-course promotional email. Every string is escaped; the
// CTA link is built server-side from the course slug against the configured
// origin — no raw user/DB HTML ever reaches the payload.

export interface AdvertisingEmailParams {
  courseTitle: string;
  courseSlug: string;
  instructorName: string;
  planName: string;
  origin: string;
}

export function renderAdvertisingEmailHtml(params: AdvertisingEmailParams): string {
  const courseUrl = `${params.origin.replace(/\/+$/, "")}/courses/${encodeURIComponent(params.courseSlug)}`;
  const badge = "SPONSORED";
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1.0" />` +
    `<title>${escapeHtml(params.courseTitle)}</title></head>` +
    `<body style="margin:0;padding:0;background:#f9fafb;">` +
    `<div style="max-width:600px;margin:0 auto;padding:24px 16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden;">` +
    `<tr><td style="padding:32px;">` +
    `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#f3e8ff;color:#7c3aed;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:16px;">${escapeHtml(badge)}</span>` +
    `<h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#111827;line-height:1.3;">${escapeHtml(params.courseTitle)}</h1>` +
    `<p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#4b5563;">${escapeHtml(params.instructorName)} is promoting "${escapeHtml(params.courseTitle)}" through the ${escapeHtml(params.planName)} campaign on LNKADEMY. It may interest you — visit the course page to learn more.</p>` +
    `<a href="${escapeHtml(courseUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#7c3aed;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">View the course</a>` +
    `</td></tr>` +
    `</table>` +
    `<p style="margin:16px 0 0;font-size:12px;color:#9ca3af;text-align:center;">LNKADEMY</p>` +
    `</div></body></html>`
  );
}
