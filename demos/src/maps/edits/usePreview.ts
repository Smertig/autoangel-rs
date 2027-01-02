import { useRef, useState } from 'react';

/** What the user is changing, as it is shown until the change is saved. */
export function usePreview<T>() {
  const [preview, setPreview] = useState<T | null>(null);
  const previewRef = useRef(preview);

  function show(next: T | null) {
    previewRef.current = next;
    setPreview(next);
  }

  /** Call it when saving starts. Returns what stops showing the preview, unless the user has changed it since. */
  function startSaving(): () => void {
    const saved = previewRef.current;
    return () => { if (previewRef.current === saved) show(null); };
  }

  return { preview, show, startSaving };
}
