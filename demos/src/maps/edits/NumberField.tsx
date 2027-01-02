import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from './edits.module.css';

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
  /** After the field. */
  children?: ReactNode;
}

/** A labeled row of a card. */
export function NumberField({ label, type, min, max, step, value, onPreview, onChange, children }: NumberFieldProps) {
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
        {children}
      </dd>
    </>
  );
}
