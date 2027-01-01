import styles from './edits.module.css';

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 14l.8-3.6L11 2.2l2.8 2.8-8.2 8.2zM9.2 4l2.8 2.8" />
    </svg>
  );
}

interface EditToggleProps {
  editing: boolean;
  onChange: (editing: boolean) => void;
  /** Number of changes made earlier. */
  changed: number;
  /** What can be done, for the tooltip. */
  title: string;
}

/** Header button that switches between viewing the original and editing. */
export function EditToggle({ editing, onChange, changed, title }: EditToggleProps) {
  if (editing) {
    return (
      <span className={styles.editing} data-testid="editing">
        <PencilIcon /> Editing
        <button
          type="button"
          className={`${styles.button} ${styles.small}`}
          onClick={() => onChange(false)}
          title="Show the original. Your changes are kept."
        >
          Done
        </button>
      </span>
    );
  }
  return (
    <button
      type="button"
      className={styles.editToggle}
      onClick={() => onChange(true)}
      title={title}
    >
      <PencilIcon /> Edit
      {changed > 0 && <span className={styles.changeCount}>{`\u00b7 ${countLabel(changed)}`}</span>}
    </button>
  );
}

export function countLabel(changed: number): string {
  return `${changed} ${changed === 1 ? 'change' : 'changes'}`;
}
