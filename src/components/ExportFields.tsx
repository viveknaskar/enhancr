import { ExportFormat, FILTER_DEFAULTS } from '../types';
import { Segmented } from './Segmented';
import { SliderRow } from './SliderRow';
import { field, fieldLabel } from './styles';

/** Export settings shared by every mode. */
export interface ExportSettings {
  format: ExportFormat;
  bgColor: string;
  fileName: string;
  extension: string;
  showBgColor: boolean;
  showQuality: boolean;
  quality: number;
  onFormatChange: (fmt: ExportFormat) => void;
  onBgColorChange: (color: string) => void;
  onFileNameChange: (name: string) => void;
  onQualityChange: (v: number) => void;
  onQualityEditStart: () => void;
}

const FORMAT_LABEL: Record<ExportFormat, string> = { auto: 'Auto', jpg: 'JPG', png: 'PNG', webp: 'WebP', avif: 'AVIF' };

interface Props {
  /** Prefix for element ids, unique to the mode showing these fields. */
  idPrefix: string;
  formats: ExportFormat[];
  settings: ExportSettings;
  fileNamePlaceholder: string;
}

export function ExportFields({ idPrefix, formats, settings, fileNamePlaceholder }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <p className={fieldLabel} id={`${idPrefix}-format`}>Format</p>
        <Segmented
          label="Format"
          options={formats.map((value) => ({ value, label: FORMAT_LABEL[value] }))}
          value={settings.format}
          onChange={settings.onFormatChange}
        />
        {settings.format === 'auto' && (
          <p className="mt-1.5 text-xs text-ink-2">Auto keeps transparency as PNG and saves photos as JPG.</p>
        )}
      </div>

      {settings.showBgColor && (
        <div>
          <label htmlFor={`${idPrefix}-bg-color`} className={fieldLabel}>Background Color</label>
          <div className="flex h-9 items-center gap-3 rounded-lg border border-line bg-field px-2 coarse:h-11">
            <input
              id={`${idPrefix}-bg-color`}
              type="color"
              value={settings.bgColor}
              onChange={(e) => settings.onBgColorChange(e.target.value)}
              className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="font-mono text-sm text-ink-2" aria-hidden="true">{settings.bgColor}</span>
          </div>
        </div>
      )}

      {settings.showQuality && (
        <SliderRow
          label="Quality"
          value={settings.quality}
          displayValue={`${settings.quality}%`}
          min={1}
          max={100}
          defaultValue={FILTER_DEFAULTS.quality}
          onChange={settings.onQualityChange}
          onEditStart={settings.onQualityEditStart}
        />
      )}

      <div>
        <label htmlFor={`${idPrefix}-file-name`} className={fieldLabel}>File Name</label>
        <div className="flex items-center rounded-lg border border-line bg-field pr-3 transition-colors focus-within:border-accent">
          <input
            id={`${idPrefix}-file-name`}
            type="text"
            value={settings.fileName}
            onChange={(e) => settings.onFileNameChange(e.target.value)}
            placeholder={fileNamePlaceholder}
            spellCheck={false}
            className={`${field} border-0 bg-transparent focus:border-0`}
          />
          <span className="shrink-0 text-sm text-ink-2">.{settings.extension}</span>
        </div>
      </div>
    </div>
  );
}
