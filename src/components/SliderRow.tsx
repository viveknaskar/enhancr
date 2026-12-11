import { useId, useRef } from 'react';
import { RotateCcw } from 'lucide-react';

/** Slider fills echo the bars in the logo: warm for color, cool for detail. */
export type SliderTone = 'warm' | 'cool' | 'neutral';

const FILL: Record<SliderTone, [string, string]> = {
  warm: ['var(--warm-from)', 'var(--warm-to)'],
  cool: ['var(--cool-from)', 'var(--cool-to)'],
  neutral: ['var(--ink-2)', 'var(--ink-2)'],
};

interface SliderRowProps {
  label: string;
  value: number;
  displayValue: string;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  tone?: SliderTone;
  onChange: (v: number) => void;
  /** Called before the first change of each drag, key press, or reset. */
  onEditStart?: () => void;
}

export function SliderRow({
  label, value, displayValue, min, max, step, defaultValue, tone = 'neutral', onChange, onEditStart,
}: SliderRowProps) {
  const id = useId();
  const isModified = defaultValue !== undefined && value !== defaultValue;
  const inputRef = useRef<HTMLInputElement>(null);

  // One drag or held key is one edit, however many changes it makes.
  const gesture = useRef<'idle' | 'started' | 'recorded'>('idle');
  const startGesture = () => { gesture.current = 'started'; };
  const endGesture = () => { gesture.current = 'idle'; };

  const handleChange = (v: number) => {
    if (gesture.current !== 'recorded') onEditStart?.();
    if (gesture.current === 'started') gesture.current = 'recorded';
    onChange(v);
  };

  // The fill runs from the default value to the current one, so a glance
  // shows how far, and which way, each adjustment has moved.
  const percent = (v: number) => ((v - min) / (max - min)) * 100;
  const origin = percent(defaultValue ?? min);
  const current = percent(value);
  const [from, to] = FILL[tone];

  return (
    <div>
      <div className="flex min-h-7 items-center justify-between gap-2 coarse:min-h-[44px]">
        <label htmlFor={id} className="text-sm text-ink">{label}</label>
        <div className="flex items-center gap-1">
          {defaultValue !== undefined && (
            <button
              type="button"
              onClick={() => {
                endGesture();
                handleChange(defaultValue);
                inputRef.current?.focus(); // This button is about to disappear
              }}
              title={`Reset ${label}`}
              aria-label={`Reset ${label} to default`}
              className={`flex h-7 w-7 items-center justify-center rounded-md text-ink-2 hover:bg-raised hover:text-ink coarse:h-11 coarse:w-11 ${
                isModified ? '' : 'invisible'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <output htmlFor={id} className={`min-w-[3.25rem] text-right text-xs tabular-nums ${isModified ? 'text-ink' : 'text-ink-2'}`}>
            {displayValue}
          </output>
        </div>
      </div>
      <div className="relative">
        {/* Inset by the thumb's radius, so the fill ends under the thumb's centre */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10px] top-1/2 h-1 -translate-y-1/2 rounded-full bg-line">
          {origin > 0 && origin < 100 && (
            <div className="absolute top-1/2 h-2.5 w-px -translate-y-1/2 bg-ink-3" style={{ left: `${origin}%` }} />
          )}
          <div
            data-testid="slider-fill"
            className="absolute inset-y-0 rounded-full"
            style={{
              left: `${Math.min(origin, current)}%`,
              width: `${Math.abs(current - origin)}%`,
              background: `linear-gradient(${current < origin ? '270deg' : '90deg'}, ${from}, ${to})`,
            }}
          />
        </div>
        <input
          ref={inputRef}
          id={id}
          type="range"
          min={min}
          max={max}
          step={step ?? 1}
          value={value}
          onPointerDown={startGesture}
          onPointerUp={endGesture}
          onKeyDown={(e) => { if (!e.repeat) startGesture(); }}
          onKeyUp={endGesture}
          onBlur={endGesture}
          onChange={(e) => handleChange(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
