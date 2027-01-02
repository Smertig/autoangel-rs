import type { BuildingPose, Vec3 } from '../worker-protocol';
import styles from './edits.module.css';
import { NumberField } from './NumberField';
import { heading, turnTo } from './types';

const raiseTo = <T extends BuildingPose>(item: T, y: number): T => ({ ...item, pos: [item.pos[0], y, item.pos[2]] });

const isTurned = ({ dir, up }: BuildingPose) => dir[2] < 1 - 1e-6 || up[1] < 1 - 1e-6;

interface PoseFieldsProps<T> {
  name: string;
  /** As it is shown. */
  item: T;
  /** What it turns around. */
  center: (item: T) => Vec3;
  onPreview: (item: T) => void;
  onChange: (title: string, edit: (item: T) => T) => void;
}

/** Rows of a card that turn and raise what is selected. */
export function PoseFields<T extends BuildingPose>({ name, item, center, onPreview, onChange }: PoseFieldsProps<T>) {
  const turn = (item: T, degrees: number) => turnTo(item, degrees, center(item));
  const reset = (item: T): T => {
    const upright: T = { ...item, dir: [0, 0, 1], up: [0, 1, 0] };
    const [from, to] = [center(item), center(upright)];
    return { ...upright, pos: item.pos.map((v, i) => v + from[i] - to[i]) as Vec3 };
  };
  return (
    <>
      <NumberField
        label="Turn"
        type="range"
        min={0}
        max={359}
        step={1}
        value={heading(item)}
        onPreview={(degrees) => onPreview(turn(item, degrees))}
        onChange={(degrees) => onChange(`Turned ${name}`, (before) => turn(before, degrees))}
      >
        <button
          className={styles.reset}
          aria-label="Reset rotation"
          title="Reset rotation"
          disabled={!isTurned(item)}
          onClick={() => {
            onPreview(reset(item));
            onChange(`Reset the rotation of ${name}`, reset);
          }}
        >
          ↺
        </button>
      </NumberField>
      <NumberField
        label="Height"
        type="number"
        step={0.1}
        value={Number(item.pos[1].toFixed(2))}
        onPreview={(y) => onPreview(raiseTo(item, y))}
        onChange={(y) => onChange(`Changed the height of ${name}`, (before) => raiseTo(before, y))}
      />
    </>
  );
}
