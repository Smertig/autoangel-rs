import { useEffect, useState } from 'react';
import { getCopiedModel, watchCopiedModel, type CopiedModel } from '@shared/util/copied-model';

/** The model copied last in any tab, as long as it is kept. */
export function useCopiedModel(): CopiedModel | null {
  const [copied, setCopied] = useState<CopiedModel | null>(null);
  useEffect(() => {
    let isActive = true;
    const load = () => void getCopiedModel().then(
      (model) => {
        if (isActive) setCopied(model);
      },
      (e) => console.warn('Failed to read the copied model:', e),
    );
    load();
    const stop = watchCopiedModel(load);
    return () => {
      isActive = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), copied.expiresAt - Date.now());
    return () => clearTimeout(timer);
  }, [copied]);
  return copied;
}
