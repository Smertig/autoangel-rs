import type { ReactNode } from 'react';
import { CopyButton } from '@shared/components/CopyButton';
import { flipZ } from '../location';
import type { BuildingInfo } from '../worker-protocol';
import edits from '../edits/edits.module.css';
import styles from './MapView.module.css';

interface BuildingCardProps {
  name: string;
  path: string;
  building: BuildingInfo;
  onFrame: () => void;
  onClose: () => void;
  /** While editing. */
  fields?: ReactNode;
  hint?: ReactNode;
  actions?: ReactNode;
}

export function BuildingCard({ name, path, building, onFrame, onClose, fields, hint, actions }: BuildingCardProps) {
  const position = flipZ(building.pos).map((v) => v.toFixed(1)).join(', ');
  return (
    <section className={`${styles.panel} ${styles.card}`} data-testid="map-selection" data-export-id={building.id}>
      <button className={styles.close} onClick={onClose} aria-label="Deselect">×</button>
      <h2>{name}</h2>
      <dl>
        <dt>ID</dt>
        <dd>{building.id}</dd>
        <dt>Position</dt>
        <dd>{position} <CopyButton text={position} title="Copy position" /></dd>
        <dt>Path</dt>
        <dd>{path} <CopyButton text={path} /></dd>
        {fields}
      </dl>
      {hint && <p className={edits.hint}>{hint}</p>}
      <div className={edits.cardActions}>
        <button className={styles.frame} onClick={onFrame}>Frame</button>
        {actions}
      </div>
    </section>
  );
}
