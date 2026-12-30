import { CopyButton } from '@shared/components/CopyButton';
import { flipZ } from '../location';
import type { BuildingInfo } from '../worker-protocol';
import styles from './MapView.module.css';

interface BuildingCardProps {
  name: string;
  path: string;
  building: BuildingInfo;
  onFrame: () => void;
  onClose: () => void;
}

export function BuildingCard({ name, path, building, onFrame, onClose }: BuildingCardProps) {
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
      </dl>
      <button className={styles.frame} onClick={onFrame}>Frame</button>
    </section>
  );
}
