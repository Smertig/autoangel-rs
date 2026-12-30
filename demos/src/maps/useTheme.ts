import { useSyncExternalStore } from 'react';
import type { Theme } from './relief';

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The theme chosen in the navigation bar. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
  );
}
