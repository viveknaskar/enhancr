import { useRef } from 'react';

interface SliderRowProps {
  label: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  onChange: (v: number) => void;
  /** Called before the first change of each drag, key press, or reset. */
  onEditStart?: () => void;
}

export function SliderRow({ label, value, displayValue, min, max, step, defaultValue, onChange, onEditStart }: SliderRowProps) {
  const isModified = defaultValue !== undefined && value !== defaultValue;

  // One drag or held key is one edit, however many changes it makes.
  const gesture = useRef<'idle' | 'started' | 'recorded'>('idle');
  const startGesture = () => { gesture.current = 'started'; };
  const endGesture = () => { gesture.current = 'idle'; };

  const handleChange = (v: number) => {
    if (gesture.current !== 'recorded') onEditStart?.();
    if (gesture.current === 'started') gesture.current = 'recorded';
    onChange(v);
  };

  return (
    <div className="space-y-2 group">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-300">{label}</span>
        <div className="flex items-center gap-1.5">
          {defaultValue !== undefined && (
            <button
              onClick={() => { endGesture(); handleChange(defaultValue); }}
              title="Reset to default"
              aria-label={`Reset ${label} to default`}
              className={`text-base leading-none text-slate-400 hover:text-violet-400 transition-opacity duration-150 opacity-0 ${
                isModified ? 'group-hover:opacity-100' : 'pointer-events-none'
              }`}
            >
              ↺
            </button>
          )}
          <span className="text-xs font-mono bg-white/10 text-violet-300 px-2 py-0.5 rounded-md min-w-[52px] text-center">
            {displayValue}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step ?? 1}
        value={value}
        aria-label={label}
        onPointerDown={startGesture}
        onPointerUp={endGesture}
        onKeyDown={(e) => { if (!e.repeat) startGesture(); }}
        onKeyUp={endGesture}
        onBlur={endGesture}
        onChange={(e) => handleChange(Number(e.target.value))}
      />
    </div>
  );
}
