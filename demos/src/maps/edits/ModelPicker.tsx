import { useMemo, useState } from 'react';
import { basename } from '@shared/util/path';
import styles from './edits.module.css';

const MAX_RESULTS = 50;

/** Paths that have every word of the text. */
export function searchModels(paths: readonly string[], text: string): string[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const found: string[] = [];
  for (const path of paths) {
    if (found.length === MAX_RESULTS) break;
    const lower = path.toLowerCase();
    if (words.every((word) => lower.includes(word))) found.push(path);
  }
  return found;
}

interface ModelPickerProps {
  /** `.ecm` files of the client. */
  paths: readonly string[];
  onPick: (path: string) => void;
}

/** Finds a model of the client to add to the map. */
export function ModelPicker({ paths, onPick }: ModelPickerProps) {
  const [text, setText] = useState('');
  const results = useMemo(() => searchModels(paths, text), [paths, text]);

  function choose(path: string) {
    setText('');
    onPick(path);
  }

  return (
    <form
      className={styles.picker}
      onSubmit={(e) => {
        e.preventDefault();
        if (results.length > 0) choose(results[0]);
      }}
    >
      <input
        placeholder="Add model"
        aria-label="Add a model by its name or folder"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return;
          setText('');
          e.currentTarget.blur();
        }}
      />
      {text.trim() !== '' && (
        <ul>
          {results.map((path) => (
            <li key={path}>
              <button type="button" title={path} onClick={() => choose(path)}>
                <span>{basename(path)}</span>
                <span>{path.split(/[\\/]/).slice(1, -1).join('/')}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className={styles.nothing}>{paths.length > 0 ? 'Nothing found' : 'models.pck is not open'}</li>
          )}
        </ul>
      )}
    </form>
  );
}
