/**
 * Serialize untrusted data for embedding inside `<script type="application/ld+json">`.
 *
 * `JSON.stringify` alone leaves `<`, `>`, `&`, U+2028 and U+2029 unescaped. In
 * an HTML script element that allows content to terminate the element early
 * (for example `</script>`) or to introduce script line separators. Replacing
 * those characters with JSON Unicode escapes keeps the output parseable while
 * preventing the browser's HTML tokenizer from seeing markup.
 */
const JSON_LD_ESCAPES: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

export function serializeJsonLd(value: unknown): string {
  const serialized = JSON.stringify(value ?? null) ?? "null";

  return serialized.replace(/[<>&\u2028\u2029]/g, (character) => JSON_LD_ESCAPES[character]);
}
