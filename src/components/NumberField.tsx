import { useEffect, useState } from 'react';
import { field, fieldLabel } from './styles';

interface Props {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number;
  /** Allow decimals. */
  decimal?: boolean;
}

/** A number above zero. It can be empty while someone types; the last real number stays in use. */
export function NumberField({ id, label, value, onChange, max = Infinity, decimal = false }: Props) {
  const [text, setText] = useState(String(value));
  useEffect(() => { setText((now) => (now === '' || Number(now) === value ? now : String(value))); }, [value]);

  return (
    <div className="flex-1">
      <label htmlFor={id} className={fieldLabel}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode={decimal ? 'decimal' : 'numeric'}
        min={1}
        max={Number.isFinite(max) ? max : undefined}
        step={decimal ? 'any' : 1}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const next = Number(e.target.value);
          if (next > 0 && next <= max && (decimal || Number.isInteger(next))) onChange(next);
        }}
        onBlur={() => setText(String(value))}
        className={field}
      />
    </div>
  );
}
