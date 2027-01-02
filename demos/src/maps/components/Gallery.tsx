import { useEffect, useRef, useState } from 'react';
import { formatLocation } from '../location';
import { useDismiss } from '@shared/hooks/useDismiss';
import { showPreview, type LoadPreview, type MapPreview } from '../previews';
import { LoadingRelief } from './LoadingRelief';
import { useTheme } from '../useTheme';
import type { LoadProgress } from '../worker-protocol';
import styles from './Gallery.module.css';

/** Shown before the dungeons and other small maps. */
const MAIN_MAPS = ['world', 'login'];

interface GalleryProps {
  /** Names of the maps. */
  maps: string[];
  loadPreview: LoadPreview;
  /** Absent when the maps do not come from a folder. */
  onChangeFolder?: () => void;
  /** Progress of the folder that will replace this one. */
  reading?: LoadProgress | null;
  /** Name of the folder, to tell the user that it has opened by itself. */
  autoOpened?: string;
  onAutoOpenedSeen?: () => void;
  error: string | null;
}

/** Whether the page reads the folder itself, so that it always knows when that ends. */
export const isReadByPage = (reading: LoadProgress | null) => reading !== null && reading.fraction !== null;

export function Gallery({
  maps, loadPreview, onChangeFolder, reading = null, autoOpened, onAutoOpenedSeen, error,
}: GalleryProps) {
  const hintRef = useRef<HTMLParagraphElement>(null);
  useDismiss(hintRef, autoOpened !== undefined, () => onAutoOpenedSeen?.());
  function changeFolder() {
    if (autoOpened !== undefined) onAutoOpenedSeen?.();
    onChangeFolder!();
  }
  const [filter, setFilter] = useState('');
  const names = [
    ...MAIN_MAPS.filter((name) => maps.includes(name)),
    ...maps.filter((name) => !MAIN_MAPS.includes(name)),
  ].filter((name) => name.includes(filter.trim().toLowerCase()));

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
        {onChangeFolder && (
          <div className={styles.folder}>
            <button
              onClick={changeFolder}
              disabled={isReadByPage(reading)}
              data-hinted={autoOpened !== undefined || undefined}
            >
              {reading?.step ?? 'Change folder'}
            </button>
            {autoOpened !== undefined && (
              <p ref={hintRef} className={styles.hint} role="status" onClick={changeFolder}>
                The last folder, <b>{autoOpened}</b>, opened automatically. Click here to choose another.
              </p>
            )}
          </div>
        )}
      </header>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {names.length === 0 && <p>No maps match “{filter}”.</p>}
      <ul>
        {names.map((name) => <Entry key={name} name={name} loadPreview={loadPreview} />)}
      </ul>
    </main>
  );
}

interface EntryProps {
  name: string;
  loadPreview: LoadPreview;
}

function Entry({ name, loadPreview }: EntryProps) {
  const theme = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [seen, setSeen] = useState(false);
  const [map, setMap] = useState<MapPreview | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      observer.disconnect();
      setSeen(true);
    });
    observer.observe(canvasRef.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!seen) return;
    let active = true;
    loadPreview(name, theme, setProgress).then(
      (preview) => {
        if (!active) return;
        showPreview(canvasRef.current!, preview);
        setFailed(false);
        setMap(preview);
      },
      (e) => {
        console.warn(`[maps] Preview of ${name} failed:`, e);
        if (active) setFailed(true);
      },
    );
    return () => { active = false; };
  }, [seen, name, theme, loadPreview]);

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
