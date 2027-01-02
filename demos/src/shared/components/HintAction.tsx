import styles from './HintAction.module.css';

interface HintActionProps {
  question: string;
  action: string;
  disabled?: boolean;
  onClick: () => void;
}

/** A line of muted text with one thing to do, e.g. "Have a patch? Apply it". */
export function HintAction({ question, action, disabled, onClick }: HintActionProps) {
  return (
    <p className={styles.hint}>
      {question}{' '}
      <button type="button" disabled={disabled} onClick={onClick}>{action}</button>
    </p>
  );
}
