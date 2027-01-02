import { useEffect, useRef } from 'react';

/** Whether a patch was dropped, and not a model of another program. */
export const findPatch = (files: Iterable<File>): File | undefined =>
  [...files].find(({ name }) => /\.(?:patch|diff)$/i.test(name));

/** Takes a patch that is dropped anywhere on the page, unless an element has used the drop itself. */
export function usePatchDrop(onPatch: (patch: File) => void): void {
  const onPatchRef = useRef(onPatch);
  onPatchRef.current = onPatch;
  useEffect(() => {
    // Without this the browser opens or downloads the dropped file.
    const allow = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      const patch = findPatch(e.dataTransfer.files);
      if (patch) onPatchRef.current(patch);
    };
    window.addEventListener('dragover', allow);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', allow);
      window.removeEventListener('drop', drop);
    };
  }, []);
}
