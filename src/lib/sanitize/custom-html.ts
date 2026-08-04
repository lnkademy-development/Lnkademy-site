import DOMPurify from "isomorphic-dompurify";

export const CUSTOM_HTML_MAX_LENGTH = 30000;
export const CUSTOM_CSS_MAX_LENGTH = 30000;
export const CUSTOM_HTML_MIN_HEIGHT = 100;
export const CUSTOM_HTML_MAX_HEIGHT = 2000;
export const CUSTOM_HTML_DEFAULT_HEIGHT = 400;

const URL_ALLOWLIST = ["/api/storage/signed", "data:image/", "#"];

function isAllowedCssUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed.startsWith("/api/storage/signed")) return true;
  if (trimmed.startsWith("data:image/")) return true;
  if (trimmed.startsWith("#")) return true;
  return false;
}

export function sanitizeCss(input: string): string {
  let css = String(input ?? "");
  if (css.length > CUSTOM_CSS_MAX_LENGTH) {
    css = css.slice(0, CUSTOM_CSS_MAX_LENGTH);
  }

  css = css.replace(/@import[^;]*;?/gi, "");
  css = css.replace(/@import\s+url\([^)]*\)\s*;?/gi, "");

  css = css.replace(/-moz-binding\s*:[^;{}]*/gi, "");
  css = css.replace(/behavior\s*:\s*url\([^)]*\)/gi, "");
  css = css.replace(/expression\s*\([^)]*\)/gi, "");
  css = css.replace(/javascript\s*:/gi, "");

  css = css.replace(/url\(\s*(["']?)(.*?)\1\s*\)/gi, (_match, _quote, inner: string) => {
    return isAllowedCssUrl(inner) ? _match : "none";
  });

  return css;
}

function sanitizeInlineStyle(value: string): string {
  return sanitizeCss(value);
}

const CUSTOM_HTML_CONFIG = {
  FORBID_TAGS: [
    "script",
    "iframe",
    "frame",
    "frameset",
    "object",
    "embed",
    "applet",
    "form",
    "input",
    "button",
    "select",
    "textarea",
    "option",
    "optgroup",
    "fieldset",
    "label",
    "meta",
    "link",
    "base",
    "style",
    "svg",
    "math",
    "video",
    "audio",
    "source",
    "track",
    "template",
    "xml",
  ],
  FORBID_ATTR: [
    "srcdoc",
    "sandbox",
    "formaction",
    "xlink:href",
    "poster",
    "autofocus",
    "target",
  ],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: true,
};

function isAllowedSrc(value: string): boolean {
  const v = String(value ?? "").trim();
  if (v === "") return false;
  if (v.startsWith("/api/storage/signed")) return true;
  if (v.startsWith("data:image/")) return true;
  if (v.startsWith("#")) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return false;
  return true;
}

export function sanitizeCustomHtml(input: string): string {
  let html = String(input ?? "");
  if (html.length > CUSTOM_HTML_MAX_LENGTH) {
    html = html.slice(0, CUSTOM_HTML_MAX_LENGTH);
  }

  DOMPurify.addHook("uponSanitizeAttribute", (node, data) => {
    if (data.attrName === "style") {
      const cleaned = sanitizeInlineStyle(data.attrValue ?? "");
      if (cleaned.trim() === "") {
        data.keepAttr = false;
      } else {
        data.attrValue = cleaned;
      }
    }
    if (data.attrName === "src" && !isAllowedSrc(data.attrValue ?? "")) {
      data.keepAttr = false;
    }
  });

  const clean = DOMPurify.sanitize(html, CUSTOM_HTML_CONFIG);

  DOMPurify.removeHook("uponSanitizeAttribute");

  return clean;
}

export function buildCustomHtmlSrcDoc(html: string, css: string, origin: string): string {
  const safeOrigin = /^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(origin)
    ? origin
    : "";
  const imgSrc = `'self' data:${safeOrigin ? ` ${safeOrigin}` : ""}`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${imgSrc}; font-src 'self' data:; connect-src 'none'; object-src 'none'; media-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'" /></head><body>${html}<style>html,body{margin:0;padding:0}${css}</style></body></html>`;
}
