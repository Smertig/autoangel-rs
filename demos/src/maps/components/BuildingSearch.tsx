import { useMemo, useState, type RefObject } from 'react';
import { basename } from '@shared/util/path';
import type { BuildingInfo } from '../worker-protocol';
import styles from './MapView.module.css';

const MAX_RESULTS = 30;

interface BuildingSearchProps {
  inputRef: RefObject<HTMLInputElement | null>;
  buildings: readonly BuildingInfo[];
  onSelect: (id: number) => void;
}

/** Buildings whose ID or model path contains the text; the exact ID goes first. */
export function searchBuildings(buildings: readonly BuildingInfo[], text: string): BuildingInfo[] {
  const query = text.trim().toLowerCase().replace(/\\/g, '/');
  if (!query) return [];
  const found: BuildingInfo[] = [];
  for (const building of buildings) {
    if (String(building.id) === query) found.unshift(building);
    else if (
      found.length <= MAX_RESULTS &&
      (String(building.id).includes(query) || building.path.toLowerCase().replace(/\\/g, '/').includes(query))
    ) found.push(building);
  }
  return found.slice(0, MAX_RESULTS);
}

export function BuildingSearch({ inputRef, buildings, onSelect }: BuildingSearchProps) {
  const [text, setText] = useState('');
  const results = useMemo(() => searchBuildings(buildings, text), [buildings, text]);

  function choose(id: number) {
    setText('');
    inputRef.current?.blur();
    onSelect(id);
  }

  return (
    <form
      className={`${styles.panel} ${styles.search}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (results.length > 0) choose(results[0].id);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        setText('');
        inputRef.current?.blur();
      }}
    >
      <input
        ref={inputRef}
        placeholder="Find building"
        aria-label="Find building by ID or model name"
        data-testid="map-search"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <kbd>/</kbd>
      {text.trim() !== '' && (
        <ul>
          {results.map((b) => (
            <li key={b.id}>
              <button type="button" data-testid="map-result" data-export-id={b.id} onClick={() => choose(b.id)}>
                <span>{basename(b.path.replace(/\\/g, '/'))}</span>
                <span>{b.id}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className={styles.nothing}>Nothing found</li>}
        </ul>
      )}
    </form>
  );
}
