import { Crop, EyeOff, FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from 'lucide-react';
import { ExportFormat, FILTER_DEFAULTS, FilterState } from '../../types';
import { ExportFields, ExportSettings } from '../ExportFields';
import { HideControls, HideSettings } from '../HideControls';
import { Panel } from '../Panel';
import { ResizeControls, ResizeSettings } from '../ResizeControls';
import { CROP_ASPECTS, CropAspect } from '../../lib/cropAspect';
import { Segmented } from '../Segmented';
import { SliderRow } from '../SliderRow';
import { Switch } from '../Switch';
import { field, fieldLabel, hint, primaryButton, secondaryButton } from '../styles';

export type EditPanel = 'transform' | 'color' | 'detail' | 'export';

type WithHistory = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => void;

interface Props {
  panel: EditPanel;
  onPanelChange: (panel: EditPanel) => void;
  transform: {
    flipH: boolean;
    flipV: boolean;
    onRotateLeft: () => void;
    onRotateRight: () => void;
    onToggleFlipH: () => void;
    onToggleFlipV: () => void;
    straighten: number;
    onStraightenChange: (degrees: number) => void;
    onStraightenStart: () => void;
  };
  crop: {
    active: boolean;
    aspect: CropAspect;
    onAspectChange: (aspect: CropAspect) => void;
    onEnter: () => void;
    onApply: () => void;
    onCancel: () => void;
  };
  hide: HideSettings;
  resize: ResizeSettings;
  filters: {
    values: FilterState;
    onChange: (key: keyof FilterState, v: number) => void;
    onEditStart: () => void;
  };
  exportSettings: ExportSettings;
  withHistory: WithHistory;
  onReset: () => void;
}

const PANELS: { value: EditPanel; label: string }[] = [
  { value: 'transform', label: 'Transform' },
  { value: 'color', label: 'Color' },
  { value: 'detail', label: 'Detail' },
  { value: 'export', label: 'Export' },
];

const FORMATS: ExportFormat[] = ['auto', 'jpg', 'png', 'webp', 'avif'];

export function EditMode({ panel, onPanelChange, transform, crop, hide, resize, filters, exportSettings, withHistory, onReset }: Props) {
  // On narrow screens one panel shows at a time; wide screens show them all.
  const shown = (p: EditPanel) => (panel === p ? 'space-y-3' : 'hidden lg:block lg:space-y-3');

  const slider = (key: keyof FilterState, label: string, display: string, max: number, tone: 'warm' | 'cool', step?: number, min = 0) => (
    <SliderRow
      label={label}
      value={filters.values[key]}
      displayValue={display}
      min={min}
      max={max}
      step={step}
      tone={tone}
      defaultValue={FILTER_DEFAULTS[key]}
      onChange={(v) => filters.onChange(key, v)}
      onEditStart={filters.onEditStart}
    />
  );
  const v = filters.values;
  const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  return (
    <div className="space-y-3">
      <Segmented label="Panel" options={PANELS} value={panel} onChange={onPanelChange} className="lg:hidden" />

      <div className={shown('transform')}>
        <Panel title="Transform">
          {crop.active ? (
            <div className="space-y-3">
              <p className={hint}>Drag the edges, corners, or box to choose what to keep.</p>
              <div>
                <label htmlFor="crop-aspect" className={fieldLabel}>Aspect Ratio</label>
                <select
                  id="crop-aspect"
                  value={crop.aspect}
                  onChange={(e) => crop.onAspectChange(e.target.value as CropAspect)}
                  className={field}
                >
                  {CROP_ASPECTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={crop.onCancel} className={secondaryButton}>Cancel</button>
                <button type="button" onClick={crop.onApply} className={primaryButton}>Apply</button>
              </div>
            </div>
          ) : hide.active ? (
            <HideControls hide={hide} />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={withHistory(transform.onRotateLeft)} className={secondaryButton}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />Rotate Left
              </button>
              <button type="button" onClick={withHistory(transform.onRotateRight)} className={secondaryButton}>
                <RotateCw className="h-4 w-4" aria-hidden="true" />Rotate Right
              </button>
              <button type="button" aria-pressed={transform.flipH} onClick={withHistory(transform.onToggleFlipH)} className={secondaryButton}>
                <FlipHorizontal className="h-4 w-4" aria-hidden="true" />Flip Horizontal
              </button>
              <button type="button" aria-pressed={transform.flipV} onClick={withHistory(transform.onToggleFlipV)} className={secondaryButton}>
                <FlipVertical className="h-4 w-4" aria-hidden="true" />Flip Vertical
              </button>
              <button type="button" onClick={crop.onEnter} className={secondaryButton}>
                <Crop className="h-4 w-4" aria-hidden="true" />Crop…
              </button>
              <button type="button" onClick={hide.onEnter} disabled={!hide.canEnter} className={secondaryButton}>
                <EyeOff className="h-4 w-4" aria-hidden="true" />Hide Area…
              </button>
            </div>
          )}
          {/* Areas are placed on the photo before it is straightened. */}
          {!hide.active && (
            <div className="mt-4">
              <SliderRow
                label="Straighten"
                value={transform.straighten}
                displayValue={`${transform.straighten > 0 ? '+' : ''}${transform.straighten}°`}
                min={-45}
                max={45}
                step={0.5}
                defaultValue={0}
                onChange={transform.onStraightenChange}
                onEditStart={transform.onStraightenStart}
              />
            </div>
          )}
        </Panel>

        <Panel title="Resize" accessory={<Switch label="Resize" checked={resize.enabled} onToggle={withHistory(resize.onToggle)} />}>
          {resize.enabled
            ? <ResizeControls idPrefix="edit" resize={resize} withHistory={withHistory} />
            : <p className={hint}>Turn on to set custom dimensions.</p>}
        </Panel>
      </div>

      <div className={shown('color')}>
        <Panel title="Color">
          <div className="space-y-2">
            {slider('brightness', 'Brightness', `${v.brightness}%`, 200, 'warm')}
            {slider('contrast', 'Contrast', `${v.contrast}%`, 200, 'warm')}
            {slider('highlights', 'Highlights', signed(v.highlights), 100, 'warm', 1, -100)}
            {slider('shadows', 'Shadows', signed(v.shadows), 100, 'warm', 1, -100)}
            {slider('temperature', 'Temperature', signed(v.temperature), 100, 'warm', 1, -100)}
            {slider('saturation', 'Saturation', `${v.saturation}%`, 200, 'warm')}
            {slider('sepia', 'Sepia', `${v.sepia}%`, 100, 'warm')}
            {slider('grayscale', 'Grayscale', `${v.grayscale}%`, 100, 'warm')}
          </div>
        </Panel>
      </div>

      <div className={shown('detail')}>
        <Panel title="Detail">
          <div className="space-y-2">
            {slider('sharpen', 'Sharpen', v.sharpen.toFixed(2), 1, 'cool', 0.01)}
            {slider('denoise', 'Noise Reduction', `${v.denoise}%`, 100, 'cool')}
            {slider('blur', 'Blur', `${v.blur} px`, 10, 'cool', 0.1)}
          </div>
        </Panel>
      </div>

      <div className={shown('export')}>
        <Panel title="Export">
          <ExportFields idPrefix="edit" formats={FORMATS} settings={exportSettings} fileNamePlaceholder="enhanced-image" />
        </Panel>
      </div>

      <button type="button" onClick={onReset} className={`${secondaryButton} w-full`}>Reset Edits</button>
    </div>
  );
}
