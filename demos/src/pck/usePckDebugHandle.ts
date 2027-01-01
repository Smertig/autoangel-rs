import { useEffect, useMemo, useRef } from 'react';
import { downloadBlob } from '@shared/util/download';
import { normalizePath } from '@shared/util/path';
import type { PackageSlot } from './usePackageSlots';

export interface PckDebugSlotSummary {
  pkgId: number;
  stem: string;
  pckName: string;
  pckSize: number;
  version: number;
  fileCount: number;
  fileList: string[];
}

export interface PckDebugMatch {
  pkgId: number;
  pckName: string;
  path: string;
}

export interface PckDebugHandle {
  readonly mode: 'local' | 'remote';
  /** Return metadata and a copy of file lists for all currently open packages. */
  getSlots(): PckDebugSlotSummary[];
  /** Case-insensitive substring search across open packages' file lists. */
  findFiles(query: string, opts?: { pkgId?: number; limit?: number }): PckDebugMatch[];
  /** Read raw decompressed bytes for a file inside an open slot. */
  readFile(pkgId: number, path: string): Promise<Uint8Array>;
  /** Decode a file as text (defaults to UTF-8). */
  readText(pkgId: number, path: string, encoding?: string): Promise<string>;
  /** Trigger a browser download of the raw bytes (ideal with Playwright's `waitForEvent('download')`). */
  downloadFile(pkgId: number, path: string): Promise<void>;
}

declare global {
  interface Window {
    __autoangelPck?: PckDebugHandle;
  }
}

const DEFAULT_FIND_LIMIT = 50;

/** The path as in the slot's file list, so that local and remote modes accept the same slash/case variants. */
export function resolveFile(slots: PackageSlot[], pkgId: number, path: string): string {
  const slot = slots.find((s) => s.pkgId === pkgId);
  if (!slot) throw new Error(`Unknown package slot: ${pkgId}`);
  const normalized = normalizePath(path);
  if (!slot.fileList.includes(normalized)) {
    throw new Error(`File not found in ${slot.pckName}: ${path}`);
  }
  return normalized;
}

export function createPckDebugHandle(
  mode: 'local' | 'remote',
  getSlots: () => PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
): PckDebugHandle {
  const readFile = async (pkgId: number, path: string): Promise<Uint8Array> =>
    getFile(pkgId, resolveFile(getSlots(), pkgId, path));

  const readText = async (pkgId: number, path: string, encoding = 'utf-8'): Promise<string> => {
    const bytes = await readFile(pkgId, path);
    return new TextDecoder(encoding).decode(bytes);
  };

  const downloadFile = async (pkgId: number, path: string): Promise<void> => {
    const bytes = await readFile(pkgId, path);
    // Copy into a standalone ArrayBuffer so subarray byteOffset/byteLength don't leak extra bytes.
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const filename = normalizePath(path).split('/').pop() || 'file.bin';
    downloadBlob(new Blob([copy]), filename);
  };

  return {
    mode,
    getSlots() {
      return getSlots().map((s) => ({
        pkgId: s.pkgId,
        stem: s.stem,
        pckName: s.pckName,
        pckSize: s.pckSize,
        version: s.version,
        fileCount: s.fileCount,
        fileList: [...s.fileList],
      }));
    },
    findFiles(query, opts) {
      const rawLimit = opts?.limit;
      const limit =
        typeof rawLimit === 'number' && Number.isFinite(rawLimit)
          ? Math.max(0, Math.floor(rawLimit))
          : DEFAULT_FIND_LIMIT;
      if (limit === 0) return [];

      const words = query.toLowerCase().split(/\s+/);
      const out: PckDebugMatch[] = [];
      for (const slot of getSlots()) {
        if (opts?.pkgId !== undefined && slot.pkgId !== opts.pkgId) continue;
        for (const path of slot.fileList) {
          const pathLower = path.toLowerCase();
          if (!words.every((word) => pathLower.includes(word))) continue;
          out.push({ pkgId: slot.pkgId, pckName: slot.pckName, path });
          if (out.length >= limit) return out;
        }
      }
      return out;
    },
    readFile,
    readText,
    downloadFile,
  };
}

/**
 * Exposes read-only `window.__autoangelPck` in both local and remote PCK viewer
 * modes so Playwright-based debugging agents can search and pull raw bytes
 * directly without fighting the file tree UI.
 */
export function usePckDebugHandle(
  mode: 'local' | 'remote',
  slots: PackageSlot[],
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>,
): PckDebugHandle {
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const getFileRef = useRef(getFile);
  getFileRef.current = getFile;

  const handle = useMemo(
    () => createPckDebugHandle(
      mode,
      () => slotsRef.current,
      (pkgId, path) => getFileRef.current(pkgId, path),
    ),
    [mode],
  );

  useEffect(() => {
    window.__autoangelPck = handle;
    return () => {
      if (window.__autoangelPck === handle) {
        delete window.__autoangelPck;
      }
    };
  }, [handle]);

  return handle;
}
