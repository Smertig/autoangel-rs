import { createPatch } from '@shared/util/create-patch';
import type { AutoangelModule } from '../../types/autoangel';
import { currentChanges, type EditHistory } from './types';

/** A patch from the original archives to the current step. */
export async function createEditsPatch(
  wasm: AutoangelModule,
  history: EditHistory,
  getOriginal: (fileId: string, path: string) => Promise<Uint8Array>,
): Promise<Blob> {
  const files = [...currentChanges(history)]
    .flatMap(([fileId, ofPackage]) =>
      [...ofPackage].map(([path, change]) => ({
        path,
        before: change.status === 'added' ? null : () => getOriginal(fileId, path),
        after: change.status === 'deleted'
          ? null
          : async () => new Uint8Array(await change.content.arrayBuffer()),
      })))
    .sort((a, b) => (a.path < b.path ? -1 : 1));
  // The patch has no names of packages, and git does not accept a file twice.
  const repeated = files.find((f, i) => f.path === files[i + 1]?.path);
  if (repeated) throw new Error(`${repeated.path} is changed in two packages.`);

  const description = history.steps
    .slice(0, history.position)
    .map((s) => `- ${s.title}`)
    .join('\n');
  return createPatch(wasm, files, description);
}
