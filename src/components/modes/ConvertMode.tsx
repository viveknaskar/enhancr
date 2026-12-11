import { ExportFormat } from '../../types';
import { formatBytes } from '../../lib/formatBytes';
import { ExportFields, ExportSettings } from '../ExportFields';
import { Panel } from '../Panel';
import { hint } from '../styles';
import { Summary } from './Summary';

interface Props {
  hasImage: boolean;
  sourceFormatLabel: string;
  outputFormatLabel: string;
  fileSize: number | null;
  estimatedSize: number | null;
  exportSettings: ExportSettings;
  /** Whether this browser can save AVIF. */
  canSaveAvif: boolean;
}

const FORMATS: ExportFormat[] = ['jpg', 'png', 'webp'];

export function ConvertMode({ hasImage, sourceFormatLabel, outputFormatLabel, fileSize, estimatedSize, exportSettings, canSaveAvif }: Props) {
  return (
    <Panel title="Convert">
      <p className={`${hint} mb-4`}>Choose a format and download a converted copy. Changes made in Edit are included, and the preview shows the converted file.</p>
      {hasImage && (
        <Summary rows={[
          { label: 'Original', value: sourceFormatLabel, detail: fileSize !== null ? formatBytes(fileSize) : undefined },
          { label: 'Converted', value: outputFormatLabel, detail: estimatedSize !== null ? `about ${formatBytes(estimatedSize)}` : 'Estimating…' },
        ]} />
      )}
      <ExportFields idPrefix="convert" formats={canSaveAvif ? [...FORMATS, 'avif'] : FORMATS} settings={exportSettings} fileNamePlaceholder="converted-image" />
    </Panel>
  );
}
