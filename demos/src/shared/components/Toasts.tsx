import { useCallback, useRef, useState, type ReactNode } from 'react';
import styles from './Toasts.module.css';

export type ToastKind = 'success' | 'neutral' | 'warning';

export interface ToastInput {
  kind: ToastKind;
  title: ReactNode;
  detail?: ReactNode;
}

export interface Toast extends ToastInput {
  id: number;
}

/** How long a toast stays visible; hover or keyboard focus pauses the countdown. */
export const TOAST_DURATION_MS = 5_000;
const MAX_TOASTS = 4;

const ICONS: Record<ToastKind, string> = { success: '+', neutral: '−', warning: '!' };

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  /** Show a toast; returns its id, which stays in `toasts` while it is visible. */
  const push = useCallback((toast: ToastInput): number => {
    const id = nextId.current++;
    setToasts((prev) => [...prev, { ...toast, id }].slice(-MAX_TOASTS));
    return id;
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, push, dismiss };
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className={styles.stack} role="status" aria-live="polite" data-testid="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className={styles.toast} data-kind={t.kind} data-testid="toast">
          <span className={styles.icon} aria-hidden>
            {ICONS[t.kind]}
          </span>
          <div className={styles.body}>
            <div className={styles.title}>{t.title}</div>
            {t.detail && <div className={styles.detail}>{t.detail}</div>}
            {/* The bar's CSS animation is the timer: hover or focus pauses both. */}
            <div
              className={styles.bar}
              data-testid="toast-countdown"
              style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
              onAnimationEnd={() => onDismiss(t.id)}
            />
          </div>
          <button
            type="button"
            className={styles.close}
            aria-label="Dismiss"
            onClick={() => onDismiss(t.id)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
