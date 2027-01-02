import type { BuildingPose } from '../worker-protocol';
import { NumberField } from './NumberField';
import { heading, turnTo } from './types';

const raiseTo = <T extends BuildingPose>(item: T, y: number): T => ({ ...item, pos: [item.pos[0], y, item.pos[2]] });

interface PoseFieldsProps<T> {
  name: string;
  /** As it is shown. */
  item: T;
  turn?: (item: T, degrees: number) => T;
  onPreview: (item: T) => void;
  onChange: (title: string, edit: (item: T) => T) => void;
}

/** Rows of a card that turn and raise what is selected. */
export function PoseFields<T extends BuildingPose>({ name, item, turn = turnTo, onPreview, onChange }: PoseFieldsProps<T>) {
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
      />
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
