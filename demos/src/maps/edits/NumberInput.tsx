import { useEffect, useRef } from 'react';

interface NumberInputProps {
  id?: string;
  label?: string;
  step: number;
  value: number;
  /** While the user is choosing. */
  onPreview: (value: number) => void;
  /** Once the value is chosen. */
  onChange: (value: number) => void;
}

export function NumberInput({ id, label, step, value, onPreview, onChange }: NumberInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const typing = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // React calls `onChange` on every input. The browser's event comes when the number is entered.
  useEffect(() => {
    const input = ref.current!;
    const change = () => {
      typing.current = false;
      if (Number.isFinite(input.valueAsNumber)) onChangeRef.current(input.valueAsNumber);
    };
    input.addEventListener('change', change);
    return () => input.removeEventListener('change', change);
  }, []);
  // Uncontrolled: while a number is being typed, it can be empty, and `value` can be rounded.
  useEffect(() => {
    const input = ref.current!;
    if (!typing.current && input.valueAsNumber !== value) input.valueAsNumber = value;
  });

  return (
    <input
      ref={ref}
      id={id}
      aria-label={label}
      title={label}
      type="number"
      step={step}
      defaultValue={value}
      onInput={(e) => {
        typing.current = true;
        const next = e.currentTarget.valueAsNumber;
        if (Number.isFinite(next)) onPreview(next);
      }}
      // There is no change if the same number was typed again.
      onBlur={() => { typing.current = false; }}
    />
  );
}
