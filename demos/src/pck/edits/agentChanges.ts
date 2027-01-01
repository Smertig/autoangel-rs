import { normalizePath } from '@shared/util/path';
import type { PackageSlot } from '../usePackageSlots';
import { newPathError } from './newPath';
import { changeTo, type Changes, type FileChange, type StepFile } from './types';

/** One change as agents ask for it. */
export type AgentChange = { pkgId: number; path: string } & (
  | { action: 'write'; text?: string; url?: string }
  | { action: 'delete' }
  | { action: 'rename'; newPath: string }
);

/** The original archives and how to read them. */
export interface Originals {
  slots: PackageSlot[];
  getFile: (pkgId: number, path: string) => Promise<Uint8Array>;
}

async function fetchContent(url: string, signal: AbortSignal): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (e) {
    throw new Error(
      `Failed to fetch ${url}: ${e instanceof Error ? e.message : String(e)}. Check that the server is running `
        + 'and sends "Access-Control-Allow-Origin: *", and that the user has allowed access to the local network.',
    );
  }
  if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
  return new Blob([await response.arrayBuffer()]);
}

async function readContent(change: AgentChange, signal: AbortSignal): Promise<Blob | null> {
  if (change.action !== 'write') return null;
  const { path, text, url } = change;
  if ((text === undefined) === (url === undefined)) {
    throw new Error(`Give either text or url to write ${path}.`);
  }
  if (url !== undefined) return fetchContent(url, signal);
  return new Blob([text!]);
}

/** New contents of the files that `changes` write, in the same order. */
export function readContents(changes: AgentChange[], signal: AbortSignal): Promise<Array<Blob | null>> {
  return Promise.all(changes.map((change) => readContent(change, signal)));
}

/** What `changes` do to the files. Fails if any of them is not possible. */
export async function planChanges(
  changes: AgentChange[],
  contents: Array<Blob | null>,
  /** Changes that are already in effect. */
  current: Changes,
  { slots, getFile }: Originals,
): Promise<Array<StepFile & { pkgId: number }>> {
  const packages = new Map(slots.map((slot) => {
    const files = new Set(slot.fileList);
    for (const [path, { status }] of current.get(slot.fileId) ?? []) {
      if (status === 'deleted') files.delete(path);
      else files.add(path);
    }
    return [slot.pkgId, { slot, files }];
  }));
  const planned = new Map<string, StepFile & { pkgId: number }>();

  for (const [i, change] of changes.entries()) {
    const { pkgId } = change;
    const pkg = packages.get(pkgId);
    if (!pkg) throw new Error(`Unknown package: ${pkgId}`);
    const { slot, files } = pkg;
    const ofPackage = current.get(slot.fileId);

    const plan = (path: string, content: Blob | null) => {
      const key = `${pkgId}:${path}`;
      if (planned.has(key)) throw new Error(`${path} is changed twice.`);
      planned.set(key, {
        pkgId, fileId: slot.fileId, path, change: changeTo(content, files.has(path), ofPackage?.get(path)),
      });
    };
    const checkNew = (path: string) => {
      const error = newPathError(path, slot.fileList[0] ?? '', files.has(path) ? [path] : []);
      if (error) throw new Error(`${path}: ${error}`);
    };

    const path = normalizePath(change.path);
    if (change.action === 'write') {
      if (!files.has(path)) checkNew(path);
      plan(path, contents[i]);
      continue;
    }
    if (!files.has(path)) throw new Error(`File not found in ${slot.pckName}: ${path}`);
    if (change.action === 'rename') {
      const newPath = normalizePath(change.newPath ?? '');
      checkNew(newPath);
      const edited = ofPackage?.get(path);
      plan(newPath, edited && 'content' in edited
        ? edited.content
        : new Blob([await getFile(pkgId, path) as Uint8Array<ArrayBuffer>]));
    }
    plan(path, null);
  }
  return [...planned.values()];
}

/** How a file differs from the original archive, for agents. */
export const describeChange = (pkgId: number, path: string, change: FileChange | null) => ({
  pkgId,
  path,
  status: change?.status ?? 'original',
  ...(change && 'content' in change && { size: change.content.size }),
});
