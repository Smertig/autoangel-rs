import { normalizePath } from '@shared/util/path';

/** Why a file cannot be added at `path` to the package of `neighbour`, or `null` if it can. */
export function newPathError(
  path: string,
  neighbour: string,
  existing: readonly string[],
): string | null {
  const normalized = normalizePath(path);
  const parts = normalized.split('/');
  if (parts.some((p) => p.trim() === '' || p === '.' || p === '..')) return 'The path is not valid.';
  // Everything in an archive is in one folder, by which the game finds the archive.
  const root = neighbour.slice(0, neighbour.indexOf('/') + 1);
  if (!normalized.startsWith(root)) return `The path must start with ${root}`;
  if (existing.includes(normalized)) return 'The file already exists: open and replace it.';
  return null;
}
