import { formatSize } from '@shared/util/files';
import type { JoinState } from '../share/useRemotePackageSlots';
import styles from './JoinProgress.module.css';

const STEPS: Array<{ stage: JoinState['stage']; todo: string; active: string; done?: string }> = [
  { stage: 'relay', todo: 'Connect to relay', active: 'Connecting to relay…', done: 'Connected to relay' },
  { stage: 'host', todo: 'Wait for host', active: 'Waiting for host…', done: 'Host responded' },
  { stage: 'download', todo: 'Load package list', active: 'Loading package list…' },
];

/** Steps a guest goes through before the host's packages can be shown. */
export function JoinProgress({ join, roomCode }: { join: JoinState; roomCode: string }) {
  const current = STEPS.findIndex((s) => s.stage === join.stage);
  const { received, size } = join.stage === 'download' ? join : { received: 0, size: null };
  const pct = size ? Math.min(100, Math.floor((received / size) * 100)) : null;

  return (
    <section className={styles.card} aria-label="Joining shared session" data-testid="join-progress">
      <h2 className={styles.title}>Joining shared session</h2>
      <div className={styles.code}>{roomCode}</div>

      <ol className={styles.steps}>
        {STEPS.map((step, i) => {
          const state = i < current ? 'done' : i === current ? 'active' : 'todo';
          return (
            <li
              key={step.stage}
              className={styles.step}
              data-state={state}
              aria-current={state === 'active' ? 'step' : undefined}
            >
              <span className={styles.marker} aria-hidden>
                {state === 'done' && (
                  <svg viewBox="0 0 12 12" width="10" height="10">
                    <path d="M2 6.5 4.8 9.2 10 3.4" />
                  </svg>
                )}
              </span>
              <span>{step[state]}</span>
              {state === 'active' && step.stage === 'download' && (
                <span className={styles.bytes}>
                  {formatSize(received)}
                  {size !== null && ` / ${formatSize(size)}`}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      <div className={styles.progress}>
        <div
          className={styles.track}
          role="progressbar"
          aria-label={STEPS[current].active}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct ?? undefined}
        >
          <div
            className={styles.fill}
            data-indeterminate={pct === null || undefined}
            style={pct === null ? undefined : { width: `${pct}%` }}
          />
        </div>
        <span className={styles.percent}>{pct !== null && `${pct}%`}</span>
      </div>
    </section>
  );
}
