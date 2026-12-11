import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { ResizeMode, ResizeUnit } from '../types';
import { Segmented } from './Segmented';
import { field, fieldLabel, hint } from './styles';

/** Resize settings and handlers, as Edit and Reduce both pass them. */
export interface ResizeSettings {
  enabled: boolean;
  width: number;
  height: number;
  unit: ResizeUnit;
  mode: ResizeMode;
  lockAspect: boolean;
  onToggle: () => void;
  onWidthChange: (v: number) => void;
  onHeightChange: (v: number) => void;
  onUnitChange: (u: ResizeUnit) => void;
  onModeChange: (m: ResizeMode) => void;
  onLockAspectToggle: () => void;
  /** Scale both sides to a percentage of the original. */
  onPercent: (percent: number) => void;
  /** Set an exact size, as the image is shown. */
  onSize: (w: number, h: number) => void;
  /** Whether the result is bigger than the original, which softens it. */
  enlarges: boolean;
}

type WithHistory = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => void;

const MODES: { value: ResizeMode; label: string }[] = [
  { value: 'fit', label: 'Fit' },
  { value: 'stretch', label: 'Stretch' },
  { value: 'crop', label: 'Fill' },
];

const PERCENTS = [25, 50, 75, 100];

const SIZES = [
  { w: 3840, h: 2160, label: '4K' },
  { w: 1920, h: 1080, label: '1080p' },
  { w: 1280, h: 720, label: '720p' },
  { w: 1080, h: 1080, label: 'Square Post' },
  { w: 1080, h: 1350, label: 'Portrait Post' },
  { w: 1080, h: 1920, label: 'Story' },
  { w: 1200, h: 630, label: 'Link Preview' },
  { w: 512, h: 512, label: 'Profile Picture' },
];

interface Props {
  idPrefix: string;
  resize: ResizeSettings;
  withHistory: WithHistory;
}

export function ResizeControls({ idPrefix, resize, withHistory }: Props) {
  const number = (handler: (v: number) => void) =>
    withHistory((e: React.ChangeEvent<HTMLInputElement>) => handler(Number(e.target.value)));

  const percentShown = resize.unit === '%' && resize.width === resize.height ? resize.width : null;

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Scale" className="grid grid-cols-4 gap-1">
        {PERCENTS.map((percent) => (
          <button
            key={percent}
            type="button"
            aria-pressed={percentShown === percent}
            onClick={withHistory(() => resize.onPercent(percent))}
            className="h-8 rounded-md bg-raised text-xs font-medium tabular-nums text-ink hover:bg-raised-hover aria-pressed:bg-selected"
          >
            {percent}%
          </button>
        ))}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-size-preset`} className={fieldLabel}>Size Preset</label>
        <select
          id={`${idPrefix}-size-preset`}
          value=""
          onChange={withHistory((e: React.ChangeEvent<HTMLSelectElement>) => {
            const [w, h] = e.target.value.split('x').map(Number);
            if (w && h) resize.onSize(w, h);
          })}
          className={field}
        >
          <option value="" disabled>Choose a size…</option>
          {SIZES.map(({ w, h, label }) => (
            <option key={label} value={`${w}x${h}`}>{label} ({w} × {h})</option>
          ))}
        </select>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor={`${idPrefix}-width`} className={fieldLabel}>Width</label>
          <input id={`${idPrefix}-width`} type="number" min={1} value={resize.width} onChange={number(resize.onWidthChange)} className={field} />
        </div>
        <button
          type="button"
          onClick={withHistory(resize.onLockAspectToggle)}
          aria-pressed={resize.lockAspect}
          aria-label="Keep Proportions"
          title="Keep Proportions"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised text-ink-2 hover:bg-raised-hover aria-pressed:bg-selected aria-pressed:text-ink"
        >
          {resize.lockAspect ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Unlock className="h-4 w-4" aria-hidden="true" />}
        </button>
        <div className="flex-1">
          <label htmlFor={`${idPrefix}-height`} className={fieldLabel}>Height</label>
          <input id={`${idPrefix}-height`} type="number" min={1} value={resize.height} onChange={number(resize.onHeightChange)} className={field} />
        </div>
        <div className="w-[4.5rem] shrink-0">
          <label htmlFor={`${idPrefix}-unit`} className={fieldLabel}>Unit</label>
          <select
            id={`${idPrefix}-unit`}
            value={resize.unit}
            onChange={withHistory((e: React.ChangeEvent<HTMLSelectElement>) => resize.onUnitChange(e.target.value as ResizeUnit))}
            className={`${field} px-2`}
          >
            <option value="px">px</option>
            <option value="%">%</option>
          </select>
        </div>
      </div>

      {resize.enlarges && <p className={hint}>Larger than the original, so it may look soft.</p>}

      {resize.unit === 'px' && (
        <Segmented label="Resize Mode" options={MODES} value={resize.mode} onChange={withHistory(resize.onModeChange)} />
      )}
    </div>
  );
}
