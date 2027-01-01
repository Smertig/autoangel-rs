import type { AnimatedModel } from 'autoangel';
import { useEffect, useId, useRef } from 'react';
import { CopyButton } from '@shared/components/CopyButton';
import shared from '@shared/edits/edits.module.css';
import { normalizePath } from '@shared/util/path';
import mapStyles from '../components/MapView.module.css';
import styles from './edits.module.css';
import { heading, modelName, turnTo } from './types';

interface NumberFieldProps {
  label: string;
  type: 'range' | 'number';
  min?: number;
  max?: number;
  step: number;
  value: number;
  /** While the user is choosing. */
  onPreview: (value: number) => void;
  /** Once the value is chosen. */
  onChange: (value: number) => void;
}

function NumberField({ label, type, min, max, step, value, onPreview, onChange }: NumberFieldProps) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // React calls `onChange` on every input. The browser's event comes when the slider is released
  // or the number is entered.
  useEffect(() => {
    const input = ref.current!;
    const change = () => { if (Number.isFinite(input.valueAsNumber)) onChangeRef.current(input.valueAsNumber); };
    input.addEventListener('change', change);
    return () => input.removeEventListener('change', change);
  }, []);
  // Uncontrolled, so that the number can be empty while it is being typed.
  useEffect(() => {
    const input = ref.current!;
    if (input.valueAsNumber !== value) input.valueAsNumber = value;
  }, [value]);

  return (
    <>
      <dt><label htmlFor={id}>{label}</label></dt>
      <dd className={styles.field}>
        <input
          ref={ref}
          id={id}
          type={type}
          min={min}
          max={max}
          step={step}
          defaultValue={value}
          onInput={(e) => {
            const next = e.currentTarget.valueAsNumber;
            if (Number.isFinite(next)) onPreview(next);
          }}
          // The keys fly again.
          onPointerUp={type === 'range' ? (e) => e.currentTarget.blur() : undefined}
        />
        {type === 'range' && <output htmlFor={id}>{value}°</output>}
      </dd>
    </>
  );
}

function raiseTo(model: AnimatedModel, y: number): AnimatedModel {
  return { ...model, pos: [model.pos[0], y, model.pos[2]] };
}

interface ModelCardProps {
  /** As it is shown. */
  model: AnimatedModel;
  onPreview: (model: AnimatedModel) => void;
  onChange: (title: string, edit: (model: AnimatedModel) => AnimatedModel | null) => void;
  onFrame: () => void;
  onClose: () => void;
}

/** The selected animated model. */
export function ModelCard({ model, onPreview, onChange, onFrame, onClose }: ModelCardProps) {
  const name = modelName(model);
  const path = normalizePath(model.model_path);
  const position = model.pos.map((v) => v.toFixed(1)).join(', ');

  return (
    <section
      className={`${mapStyles.panel} ${mapStyles.card}`}
      data-testid="model-selection"
      data-export-id={model.export_id}
    >
      <button className={mapStyles.close} onClick={onClose} aria-label="Deselect">×</button>
      <h2>{name}</h2>
      <dl>
        <dt>Position</dt>
        <dd>{position} <CopyButton text={position} title="Copy position" /></dd>
        <dt>Path</dt>
        <dd>{path} <CopyButton text={path} /></dd>
        <NumberField
          label="Turn"
          type="range"
          min={0}
          max={359}
          step={1}
          value={heading(model)}
          onPreview={(degrees) => onPreview(turnTo(model, degrees))}
          onChange={(degrees) => onChange(`Turned ${name}`, (before) => turnTo(before, degrees))}
        />
        <NumberField
          label="Height"
          type="number"
          step={0.1}
          value={Number(model.pos[1].toFixed(2))}
          onPreview={(y) => onPreview(raiseTo(model, y))}
          onChange={(y) => onChange(`Changed the height of ${name}`, (before) => raiseTo(before, y))}
        />
      </dl>
      <p className={styles.hint}>Drag the model to move it.</p>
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
