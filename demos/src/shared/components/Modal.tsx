import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import styles from './Modal.module.css';

interface ModalProps {
  title: string;
  /** Escape or a press outside of the window. */
  onClose: () => void;
  /** Buttons at the bottom; the first one gets the focus if nothing in `children` can. */
  actions: ReactNode;
  children: ReactNode;
  testId?: string;
  /** For lists of files and the like. */
  wide?: boolean;
}

/** A window over the page, open as long as it is rendered. */
export function Modal({ title, onClose, actions, children, testId, wide = false }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={wide ? `${styles.modal} ${styles.wide}` : styles.modal}
      aria-labelledby={titleId}
      data-testid={testId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>{title}</h2>
        {children}
        <div className={styles.actions}>{actions}</div>
      </div>
    </dialog>
  );
}
