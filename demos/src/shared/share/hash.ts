/** URL hash helpers for `#share=<code>` invite links (works on GitHub Pages). */

export const SHARE_HASH_KEY = 'share';
/** Optional name a guest gives itself: `#share=<code>&name=<name>`. */
const GUEST_NAME_HASH_KEY = 'name';

function parseHashParam(hash: string, key: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  return new URLSearchParams(raw).get(key)?.trim() || null;
}

export function parseShareCodeFromHash(hash: string): string | null {
  return parseHashParam(hash, SHARE_HASH_KEY);
}

export function parseGuestNameFromHash(hash: string): string | null {
  return parseHashParam(hash, GUEST_NAME_HASH_KEY);
}

export function buildShareUrl(roomCode: string, href = window.location.href): string {
  const url = new URL(href);
  url.hash = `${SHARE_HASH_KEY}=${encodeURIComponent(roomCode)}`;
  return url.toString();
}

export function clearShareCodeFromHash(): void {
  const url = new URL(window.location.href);
  if (!url.hash) return;
  const params = new URLSearchParams(url.hash.slice(1));
  if (!params.has(SHARE_HASH_KEY)) return;
  params.delete(SHARE_HASH_KEY);
  params.delete(GUEST_NAME_HASH_KEY);
  const nextHash = params.toString();
  url.hash = nextHash ? `#${nextHash}` : '';
  window.history.replaceState(null, '', url.toString());
}
