/**
 * SVG text escaping.
 *
 * v1's `escapeXml` handled only `& < >`, which is fine for text nodes but
 * unsafe for attribute values — a quote in an artist name would break out of
 * the attribute. These are split so the distinction is explicit at each call
 * site rather than left to chance.
 */
export function escapeText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeAttr(value: unknown): string {
  return escapeText(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Only data: and https: images may be embedded — an exported SVG should never
 *  phone home, and `javascript:` must never reach an `href`. */
export function safeImageHref(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^(data:image\/|https:\/\/)/i.test(value) ? value : null;
}
