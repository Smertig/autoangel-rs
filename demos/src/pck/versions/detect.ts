import type { PackageSlot } from '../usePackageSlots';
import { FORMATS, readVersion, type Versions } from './formats';

/** Reading all files of large packages takes minutes, and clients mix versions all over them. */
const SAMPLE_SIZE = 400;

/** The newest version found by package and format. */
const found = new Map<string, number>();

async function detect(
  { pkgId, fileList }: PackageSlot,
  ext: string,
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
  signal: AbortSignal,
): Promise<number | null> {
  const paths = fileList.filter((p) => p.endsWith(ext));
  const step = Math.max(1, paths.length / SAMPLE_SIZE);
  let newest: number | null = null;
  for (let i = 0; i < paths.length; i += step) {
    signal.throwIfAborted();
    const data = await getFile(pkgId, paths[Math.floor(i)]).catch(() => null);
    const version = data && readVersion(data);
    if (version !== null) newest = Math.max(newest ?? 0, version);
  }
  return newest;
}

/**
 * The newest versions in a sample of files of the original packages, as a hint at what their
 * client can read.
 */
export async function detectVersions(
  slots: readonly PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
  signal: AbortSignal,
): Promise<Versions> {
  const newest: Record<string, number> = {};
  await Promise.all(slots.map(async (slot) => {
    for (const { ext } of FORMATS) {
      const key = `${slot.fileId}|${ext}`;
      const version = found.get(key) ?? await detect(slot, ext, getFile, signal);
      if (version === null) continue;
      found.set(key, version);
      newest[ext] = Math.max(newest[ext] ?? 0, version);
    }
  }));
  return newest;
}
