/** URL hash helpers for `#share=<code>` invite links (works on GitHub Pages). */

export const SHARE_HASH_KEY = 'share';

export function parseShareCodeFromHash(hash: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const code = params.get(SHARE_HASH_KEY)?.trim();
  return code ? code : null;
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
  const nextHash = params.toString();
  url.hash = nextHash ? `#${nextHash}` : '';
  window.history.replaceState(null, '', url.toString());
}
