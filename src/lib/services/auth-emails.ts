/**
 * The two account emails (verify address, reset password) share one template:
 * a single column, inline styles, one button, and the raw link underneath for
 * clients that strip buttons. Phones are the target device, so nothing wider
 * than 600px and no multi-column layout.
 */
export function renderAuthEmail(params: {
  heading: string;
  intro: string;
  ctaLabel: string;
  url: string;
  footnote: string;
}): string {
  const { heading, intro, ctaLabel, url, footnote } = params;
  return `<div style="margin:0;padding:0;background:#f5f6f8;">
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;">
    <div style="background:#ffffff;border-radius:12px;padding:28px 24px;">
      <p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#2563eb;">LNKADEMY</p>
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#111827;">${heading}</h1>
      <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#4b5563;">${intro}</p>
      <a href="${url}" style="display:block;padding:14px 24px;background:#2563eb;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:16px;text-align:center;">${ctaLabel}</a>
      <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#9ca3af;">
        If the button does not work, copy this link into your browser:<br />
        <a href="${url}" style="color:#2563eb;word-break:break-all;">${url}</a>
      </p>
    </div>
    <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#9ca3af;text-align:center;">${footnote}</p>
  </div>
</div>`;
}
