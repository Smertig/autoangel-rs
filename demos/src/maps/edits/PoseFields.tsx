import { useId, useState } from 'react';
import type { BuildingPose, Vec3 } from '../worker-protocol';
import styles from './edits.module.css';
import { NumberInput } from './NumberInput';
import { AXES, directionOf, rotationOf, turnTitle } from './types';

const raiseTo = <T extends BuildingPose>(item: T, y: number): T => ({ ...item, pos: [item.pos[0], y, item.pos[2]] });

const isTurned = ({ dir, up }: BuildingPose) => dir[2] < 1 - 1e-6 || up[1] < 1 - 1e-6;

/** Whether these degrees give the direction that the item has. */
function fits(degrees: Vec3, { dir, up }: BuildingPose): boolean {
  const given = directionOf(degrees);
  return [...given.dir, ...given.up].every((v, i) => Math.abs(v - [...dir, ...up][i]) < 1e-5);
}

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
  const heightId = useId();
  /** Kept as they are: for 100 degrees around X, `rotationOf` gives 80 and changes the other two. */
  const [entered, setEntered] = useState<Vec3>([0, 0, 0]);
  const degrees = fits(entered, item) ? entered : rotationOf(item);

  const rotateTo = (item: T, degrees: Vec3): T => {
    const rotated: T = { ...item, ...directionOf(degrees) };
    const [from, to] = [center(item), center(rotated)];
    return { ...rotated, pos: item.pos.map((v, i) => v + from[i] - to[i]) as Vec3 };
  };
  const preview = (next: Vec3) => {
    setEntered(next);
    onPreview(rotateTo(item, next));
  };

  return (
    <>
      <dt>Rotation</dt>
      <dd className={`${styles.field} ${styles.rotation}`}>
        {AXES.map((axis, i) => {
          const withAxis = (value: number) => degrees.map((v, k) => (k === i ? value : v)) as Vec3;
          return (
            <NumberInput
              key={axis}
              label={`Rotation ${axis.toUpperCase()}`}
              step={1}
              value={Number(degrees[i].toFixed(1)) % 360 || 0}
              onPreview={(value) => preview(withAxis(value))}
              onChange={(value) => onChange(turnTitle(axis, name), (before) => rotateTo(before, withAxis(value)))}
            />
          );
        })}
        <button
          className={styles.reset}
          aria-label="Reset rotation"
          title="Reset rotation"
          disabled={!isTurned(item)}
          onClick={() => {
            preview([0, 0, 0]);
            onChange(`Reset the rotation of ${name}`, (before) => rotateTo(before, [0, 0, 0]));
          }}
        >
          <svg
            viewBox="0 0 16 16"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2.5 2.5v3.7h3.7M2.9 6A5.6 5.6 0 1 1 2.5 9.2" />
          </svg>
        </button>
      </dd>
      <dt><label htmlFor={heightId}>Height</label></dt>
      <dd className={styles.field}>
        <NumberInput
          id={heightId}
          step={0.1}
          value={Number(item.pos[1].toFixed(2))}
          onPreview={(y) => onPreview(raiseTo(item, y))}
          onChange={(y) => onChange(`Changed the height of ${name}`, (before) => raiseTo(before, y))}
        />
      </dd>
    </>
  );
}
