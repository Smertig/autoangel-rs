import type { ReactNode } from 'react';
import styles from './DiffBadge.module.css';

interface DiffBadgeProps {
  status: 'added' | 'deleted' | 'modified' | 'unchanged' | 'pending';
  children: ReactNode;
}

/** Coloured label of how a file differs from its original. */
export function DiffBadge({ status, children }: DiffBadgeProps) {
  return <span className={`${styles.badge} ${styles[status] ?? ''}`}>{children}</span>;
}
