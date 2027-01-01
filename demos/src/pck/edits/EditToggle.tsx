import styles from './edits.module.css';

interface EditToggleProps {
  editing: boolean;
  onChange: (editing: boolean) => void;
  /** Number of files changed earlier. */
  changed: number;
}

/** Header button that switches between viewing the original archives and editing. */
export function EditToggle({ editing, onChange, changed }: EditToggleProps) {
  if (editing) {
    return (
      <span className={styles.editing} data-testid="editing">
        {'\u270e'} Editing
        <button
          type="button"
          className={`${styles.button} ${styles.small}`}
          onClick={() => onChange(false)}
          title="Show the original files. Your changes are kept."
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
      title="Change files and download a patch. The archives stay as they are."
    >
      {'\u270e'} Edit
      {changed > 0 && <span className={styles.changeCount}>{`\u00b7 ${countLabel(changed)}`}</span>}
    </button>
  );
}

export function countLabel(changed: number): string {
  return `${changed} ${changed === 1 ? 'change' : 'changes'}`;
}
