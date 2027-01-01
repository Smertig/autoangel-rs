import { useState } from 'react';
import type { ReactNode } from 'react';
import styles from './edits.module.css';

/** Several panels in the place of one; `tabs` maps titles to contents. */
export function PanelTabs({ tabs }: { tabs: Record<string, ReactNode> }) {
  const [selected, setSelected] = useState(Object.keys(tabs)[0]);
  return (
    <>
      <div className={styles.tabs} role="tablist">
        {Object.keys(tabs).map((title) => (
          <button
            key={title}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={title === selected}
            onClick={() => setSelected(title)}
          >
            {title}
          </button>
        ))}
      </div>
      {tabs[selected]}
    </>
  );
}
