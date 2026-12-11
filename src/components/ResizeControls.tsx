import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { ResizeMode, ResizeUnit } from '../types';
import { Segmented } from './Segmented';
import { field, fieldLabel } from './styles';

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
}

type WithHistory = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => void;

const MODES: { value: ResizeMode; label: string }[] = [
  { value: 'fit', label: 'Fit' },
  { value: 'stretch', label: 'Stretch' },
  { value: 'crop', label: 'Fill' },
];

interface Props {
  idPrefix: string;
  resize: ResizeSettings;
  withHistory: WithHistory;
}

export function ResizeControls({ idPrefix, resize, withHistory }: Props) {
  const number = (handler: (v: number) => void) =>
    withHistory((e: React.ChangeEvent<HTMLInputElement>) => handler(Number(e.target.value)));

  return (
    <div className="space-y-3">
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

      {resize.unit === 'px' && (
        <Segmented label="Resize Mode" options={MODES} value={resize.mode} onChange={withHistory(resize.onModeChange)} />
      )}
    </div>
  );
}
