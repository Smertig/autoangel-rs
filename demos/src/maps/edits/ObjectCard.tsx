import type { ReactNode } from 'react';
import { CopyButton } from '@shared/components/CopyButton';
import shared from '@shared/edits/edits.module.css';
import mapStyles from '../components/MapView.module.css';
import { formatPosition } from '../location';
import type { BuildingPose } from '../worker-protocol';
import { PoseFields } from './PoseFields';
import styles from './edits.module.css';

interface ObjectCardProps<T> {
  /** What it is, for tests. */
  kind: string;
  name: string;
  /** Of its file, in the archives. */
  path: string;
  /** As it is shown. */
  object: T;
  onPreview: (object: T) => void;
  onChange: (title: string, edit: (object: T) => T | null) => void;
  onFrame: () => void;
  onClose: () => void;
  hint: string;
  /** More rows. */
  children: ReactNode;
}

/** The selected object of the map, unless it is a building. */
export function ObjectCard<T extends BuildingPose & { export_id: number }>({
  kind, name, path, object, onPreview, onChange, onFrame, onClose, hint, children,
}: ObjectCardProps<T>) {
  const position = formatPosition(object.pos);
  return (
    <section
      className={`${mapStyles.panel} ${mapStyles.card}`}
      data-testid={`${kind}-selection`}
      data-export-id={object.export_id}
    >
      <button className={mapStyles.close} onClick={onClose} aria-label="Deselect">×</button>
      <h2>{name}</h2>
      <dl>
        <dt>Position</dt>
        <dd>{position} <CopyButton text={position} title="Copy position" /></dd>
        <dt>Path</dt>
        <dd>{path} <CopyButton text={path} /></dd>
        <PoseFields name={name} item={object} center={({ pos }) => pos} onPreview={onPreview} onChange={onChange} />
        {children}
      </dl>
      <p className={styles.hint}>{hint}</p>
      <div className={styles.cardActions}>
        <button className={mapStyles.frame} onClick={onFrame}>Frame</button>
        <button
          className={`${shared.button} ${shared.danger}`}
          onClick={() => onChange(`Deleted ${name}`, () => null)}
        >
          Delete
        </button>
      </div>
    </section>
  );
}
