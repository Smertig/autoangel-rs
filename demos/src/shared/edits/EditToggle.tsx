import styles from './edits.module.css';

export function PencilIcon() {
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

/** Starts editing; then, and while there are changes, switches between the original and the edited. */
export function EditToggle({ editing, onChange, changed, title }: EditToggleProps) {
  if (!editing && changed === 0) {
    return (
      <button type="button" className={styles.editToggle} onClick={() => onChange(true)} title={title}>
        <PencilIcon /> Edit
      </button>
    );
  }
  return (
    <span className={styles.versions} role="group" aria-label="Shown version">
      <button
        type="button"
        aria-pressed={!editing}
        onClick={() => onChange(false)}
        title="Show the original. Your changes are kept."
      >
        Original
      </button>
      <button
        type="button"
        className={styles.edited}
        aria-pressed={editing}
        onClick={() => onChange(true)}
        title={changed > 0 ? `${countLabel(changed)}. ${title}` : title}
      >
        <PencilIcon /> {changed > 0 ? `Edited \u00b7 ${changed}` : 'Editing'}
      </button>
    </span>
  );
}

export function countLabel(changed: number): string {
  return `${changed} ${changed === 1 ? 'change' : 'changes'}`;
}
