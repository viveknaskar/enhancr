import type { BatchResize } from '../../lib/batch';
import type { AppMode, ExportFormat } from '../../types';
import { ExportFields, ExportSettings } from '../ExportFields';
import { NumberField } from '../NumberField';
import { Panel } from '../Panel';
import { Segmented } from '../Segmented';
import { Switch } from '../Switch';
import type { TargetSizeSettings } from '../TargetSize';
import { hint, secondaryButton } from '../styles';

interface Props {
  mode: AppMode;
  count: number;
  /** Settings are locked while the images are being converted. */
  running: boolean;
  exportSettings: ExportSettings;
  target: TargetSizeSettings;
  resize: BatchResize;
  onResizeChange: (resize: BatchResize) => void;
  onModeChange: (mode: AppMode) => void;
}

const FORMATS: ExportFormat[] = ['jpg', 'png', 'webp', 'avif'];
const RESIZE_BY = [{ value: 'percent', label: 'Percentage' }, { value: 'side', label: 'Longest Side' }] as const;

/** Settings that apply to every image in the list. */
export function BatchMode({ mode, count, running, exportSettings, target, resize, onResizeChange, onModeChange }: Props) {
  if (mode === 'edit' || mode === 'split') {
    const name = mode === 'edit' ? 'Edit' : 'Split';
    return (
      <Panel title={name}>
        <p className={`${hint} mb-4`}>{name} works on one image at a time. To change every image in the list, convert or reduce them.</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => onModeChange('convert')} className={`${secondaryButton} flex-1`}>Convert All</button>
          <button type="button" onClick={() => onModeChange('reduce')} className={`${secondaryButton} flex-1`}>Reduce All</button>
        </div>
      </Panel>
    );
  }

  const reducing = mode === 'reduce';
  const files = count === 1 ? 'the image' : `all ${count} images`;
  return (
    <fieldset disabled={running} aria-label="Settings for every image" className="min-w-0 space-y-3 transition-opacity disabled:opacity-50">
      <Panel title={reducing ? 'Reduce' : 'Convert'}>
        <p className={`${hint} mb-4`}>
          These settings apply to {files}. {count > 1 && 'They download together as one ZIP file.'}
        </p>
        <ExportFields idPrefix="batch" formats={FORMATS} settings={exportSettings} target={reducing ? target : undefined} />
      </Panel>
      {reducing && (
        <Panel title="Resize" accessory={<Switch label="Resize" checked={resize.enabled} onToggle={() => onResizeChange({ ...resize, enabled: !resize.enabled })} />}>
          {resize.enabled ? (
            <div className="space-y-4">
              <Segmented label="Resize By" options={[...RESIZE_BY]} value={resize.by} onChange={(by) => onResizeChange({ ...resize, by })} />
              {resize.by === 'percent'
                ? <NumberField key="percent" id="batch-percent" label="Percent" value={resize.percent} max={100} onChange={(percent) => onResizeChange({ ...resize, percent })} />
                : <NumberField key="side" id="batch-side" label="Pixels" value={resize.side} max={16384} onChange={(side) => onResizeChange({ ...resize, side })} />}
              {resize.by === 'side' && <p className={hint}>Images already smaller than this keep their size.</p>}
            </div>
          ) : <p className={hint}>Off: every image keeps its dimensions.</p>}
        </Panel>
      )}
    </fieldset>
  );
}
