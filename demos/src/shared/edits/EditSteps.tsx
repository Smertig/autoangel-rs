import type { ReactNode } from 'react';
import type { History, Step } from './history';
import styles from './edits.module.css';

function UndoIcon({ mirrored = false }: { mirrored?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      transform={mirrored ? 'scale(-1 1)' : undefined}
      aria-hidden="true"
    >
      <path d="M5.5 2.5L2 6l3.5 3.5M2 6h7.5a4 4 0 0 1 0 8H6" />
    </svg>
  );
}

/** Time of a step made today, date of an older one. */
function stepTime(at: number): string {
  const date = new Date(at);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface EditStepsProps<S extends Step> {
  history: History<S>;
  /** What there is before the first step. */
  original: string;
  /** Tooltip of a step. */
  describe?: (step: S) => string;
  /** Buttons before Undo and Redo. */
  actions?: ReactNode;
  onGoTo: (position: number) => void;
}

/** Steps of the edits, newest first, with undo and redo. */
export function EditSteps<S extends Step>({
  history: { steps, position }, original, describe, actions, onGoTo,
}: EditStepsProps<S>) {
  const smallButton = `${styles.button} ${styles.small}`;

  return (
    <>
      <header className={styles.panelHeader}>
        <span className={styles.panelTitle}>History</span>
        {actions}
        <button
          type="button"
          className={smallButton}
          disabled={position === 0}
          onClick={() => onGoTo(position - 1)}
        >
          <UndoIcon /> Undo
        </button>
        <button
          type="button"
          className={smallButton}
          disabled={position === steps.length}
          onClick={() => onGoTo(position + 1)}
        >
          <UndoIcon mirrored /> Redo
        </button>
      </header>

      <ol className={styles.steps} reversed>
        {steps.map((step, i) => (
          <li key={i}>
            <button
              type="button"
              className={i < position ? styles.step : `${styles.step} ${styles.undone}`}
              aria-current={i + 1 === position ? 'step' : undefined}
              title={describe?.(step)}
              onClick={() => onGoTo(i + 1)}
            >
              <span className={styles.stepTitle}>{step.byAgent && 'Agent: '}{step.title}</span>
              <span className={styles.stepTime} title={new Date(step.at).toLocaleString()}>
                {stepTime(step.at)}
              </span>
            </button>
          </li>
        )).reverse()}
        <li>
          <button
            type="button"
            className={styles.step}
            aria-current={position === 0 ? 'step' : undefined}
            onClick={() => onGoTo(0)}
          >
            <span className={styles.stepTitle}>{original}</span>
          </button>
        </li>
      </ol>
    </>
  );
}
