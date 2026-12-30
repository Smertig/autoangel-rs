import { useEffect, useRef, useState } from 'react';
import type { CallWorker } from '../App';
import type { MapFiles } from '../client-files';
import { formatLocation } from '../location';
import { drawRelief } from '../relief';
import { LoadingRelief } from './LoadingRelief';
import { useTheme } from '../useTheme';
import type { LoadProgress, MapOverview } from '../worker-protocol';
import styles from './Gallery.module.css';

const PREVIEW_CELLS = 256;
/** Shown before the dungeons and other small maps. */
const MAIN_MAPS = ['world', 'login'];

interface GalleryProps {
  maps: Map<string, MapFiles>;
  /** Already requested previews by map name; the gallery adds to it. */
  previews: Map<string, Promise<MapOverview>>;
  call: CallWorker;
  /** Absent when the maps do not come from a folder. */
  onChangeFolder?: () => void;
  error: string | null;
}

export function Gallery({ maps, previews, call, onChangeFolder, error }: GalleryProps) {
  const [filter, setFilter] = useState('');
  const names = [
    ...MAIN_MAPS.filter((name) => maps.has(name)),
    ...[...maps.keys()].filter((name) => !MAIN_MAPS.includes(name)),
  ].filter((name) => name.includes(filter.trim().toLowerCase()));

  function preview(name: string, onProgress: (progress: LoadProgress) => void): Promise<MapOverview> {
    let result = previews.get(name);
    if (!result) {
      result = call<MapOverview>(
        { type: 'preview', name, files: maps.get(name)!, maxCells: PREVIEW_CELLS }, [], onProgress,
      );
      previews.set(name, result);
    }
    return result;
  }

  return (
    <main className={styles.gallery}>
      <header>
        <h1>World atlas</h1>
        <input
          type="search"
          placeholder="Filter maps"
          aria-label="Filter maps"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {onChangeFolder && <button onClick={onChangeFolder}>Change folder</button>}
      </header>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {names.length === 0 && <p>No maps match “{filter}”.</p>}
      <ul>
        {names.map((name) => <Entry key={name} name={name} preview={preview} />)}
      </ul>
    </main>
  );
}

interface EntryProps {
  name: string;
  preview: (name: string, onProgress: (progress: LoadProgress) => void) => Promise<MapOverview>;
}

function Entry({ name, preview }: EntryProps) {
  const theme = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [map, setMap] = useState<MapOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);

  useEffect(() => {
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      preview(name, setProgress).then(
        (result) => { if (active) setMap(result); },
        (e) => {
          console.warn(`[maps] Preview of ${name} failed:`, e);
          if (active) setFailed(true);
        },
      );
    });
    observer.observe(canvasRef.current!);
    return () => { active = false; observer.disconnect(); };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (map) drawRelief(canvasRef.current!, map, theme);
  }, [map, theme]);

  const km = (meters: number) => Number((meters / 1000).toFixed(1));
  return (
    <li>
      <a href={formatLocation({ map: name })} data-testid="map-entry" data-map={name}>
        <span className={styles.picture}>
          <canvas ref={canvasRef} />
          {!map && !failed && <LoadingRelief progress={progress} />}
        </span>
        <span className={styles.caption}>
          <b>{name}</b>
          <span>{failed ? 'No preview' : map && `${km(map.width)} × ${km(map.length)} km`}</span>
        </span>
      </a>
    </li>
  );
}
