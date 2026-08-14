/**
 * v1 rendered `sourceUrl` straight into an `href` after only HTML-escaping it.
 * Escaping quotes does not stop `javascript:` or `data:` schemes, and the URL
 * came from model output — untrusted by construction. Even though lookup data
 * now comes from named APIs rather than an LLM, remote strings still land in
 * links, so every URL passes through here before rendering.
 */
const SAFE_SCHEMES = new Set(['http:', 'https:']);

export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null; // relative or malformed — nothing external to link to
  }
  return SAFE_SCHEMES.has(parsed.protocol) ? parsed.toString() : null;
}
