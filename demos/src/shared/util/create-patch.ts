import type { AutoangelModule } from '../../types/autoangel';

export interface PatchedFile {
  path: string;
  /** Reads the old contents; `null` for an added file. */
  before: (() => Promise<Uint8Array>) | null;
  /** Reads the new contents; `null` for a deleted file. */
  after: (() => Promise<Uint8Array>) | null;
}

/** Create a patch in the format of `git diff --binary`, reading one file at a time. */
export async function createPatch(
  wasm: AutoangelModule,
  files: readonly PatchedFile[],
  description: string,
  { signal, onProgress }: { signal?: AbortSignal; onProgress?: (done: number) => void } = {},
): Promise<Blob> {
  const builder = new wasm.PatchBuilder();
  try {
    const parts: Blob[] = [];
    for (const { path, before, after } of files) {
      const oldContent = await before?.();
      signal?.throwIfAborted();
      const newContent = await after?.();
      signal?.throwIfAborted();
      const part = builder.addFile(path, oldContent, newContent);
      // The browser may keep blobs on the disk.
      parts.push(new Blob([part as Uint8Array<ArrayBuffer>]));
      onProgress?.(parts.length);
    }
    return new Blob([builder.header(description), ...parts]);
  } finally {
    builder.free();
  }
}
