import type { AutoangelModule } from '../../types/autoangel';
import { currentChanges, type EditHistory } from './types';

/** A patch from the original archives to the current step, in the format of `git diff --binary`. */
export async function createPatch(
  wasm: AutoangelModule,
  history: EditHistory,
  getOriginal: (fileId: string, path: string) => Promise<Uint8Array>,
): Promise<Blob> {
  const files = [...currentChanges(history)]
    .flatMap(([fileId, ofPackage]) =>
      [...ofPackage].map(([path, change]) => ({ fileId, path, change })))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  // The patch has no names of packages, and git does not accept a file twice.
  const repeated = files.find((f, i) => f.path === files[i + 1]?.path);
  if (repeated) throw new Error(`${repeated.path} is changed in two packages.`);

  const builder = new wasm.PatchBuilder();
  try {
    const parts: BlobPart[] = [];
    for (const { fileId, path, change } of files) {
      const before = change.status === 'added' ? undefined : await getOriginal(fileId, path);
      const after = change.status === 'deleted'
        ? undefined
        : new Uint8Array(await change.content.arrayBuffer());
      parts.push(builder.addFile(path, before, after) as Uint8Array<ArrayBuffer>);
    }
    const description = history.steps
      .slice(0, history.position)
      .map((s) => `- ${s.title}`)
      .join('\n');
    return new Blob([builder.header(description), ...parts]);
  } finally {
    builder.free();
  }
}
