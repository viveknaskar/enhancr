import { ExportFormat } from '../../types';
import { formatBytes } from '../../lib/formatBytes';
import { ExportFields, ExportSettings } from '../ExportFields';
import { Panel } from '../Panel';
import { ResizeControls, ResizeSettings } from '../ResizeControls';
import { Switch } from '../Switch';
import { hint } from '../styles';
import { Summary } from './Summary';

type WithHistory = <T extends unknown[]>(fn: (...args: T) => void) => (...args: T) => void;
type Dims = { w: number; h: number } | null;

interface Props {
  hasImage: boolean;
  sourceFormatLabel: string;
  outputFormatLabel: string;
  originalDimensions: Dims;
  outDims: Dims;
  fileSize: number | null;
  estimatedSize: number | null;
  resize: ResizeSettings;
  exportSettings: ExportSettings;
  withHistory: WithHistory;
  /** Whether this browser can save AVIF. */
  canSaveAvif: boolean;
}

const FORMATS: ExportFormat[] = ['jpg', 'png', 'webp'];
const dims = (d: Dims) => (d ? `${d.w} × ${d.h}` : '');

function savings(original: number | null, estimate: number | null) {
  if (estimate === null) return 'Estimating…';
  const size = `about ${formatBytes(estimate)}`;
  if (original === null || original === 0) return size;
  const change = Math.round((1 - estimate / original) * 100);
  return change > 0 ? `${size}, ${change}% smaller` : `${size}, not smaller`;
}

export function ReduceMode({
  hasImage, sourceFormatLabel, outputFormatLabel, originalDimensions, outDims,
  fileSize, estimatedSize, resize, exportSettings, withHistory, canSaveAvif,
}: Props) {
  return (
    <div className="space-y-3">
      <Panel title="Reduce">
        <p className={`${hint} mb-4`}>Make the file smaller by resizing, lowering quality, or changing format. The preview shows the reduced file; hold Compare to see full quality.</p>
        {hasImage && (
          <Summary rows={[
            { label: 'Original', value: `${dims(originalDimensions)} ${sourceFormatLabel}`, detail: fileSize !== null ? formatBytes(fileSize) : undefined },
            { label: 'Reduced', value: `${dims(outDims)} ${outputFormatLabel}`, detail: savings(fileSize, estimatedSize) },
          ]} />
        )}
        <ExportFields idPrefix="reduce" formats={canSaveAvif ? [...FORMATS, 'avif'] : FORMATS} settings={exportSettings} fileNamePlaceholder="reduced-image" />
      </Panel>
      <Panel title="Resize" accessory={<Switch label="Resize" checked={resize.enabled} onToggle={withHistory(resize.onToggle)} />}>
        {resize.enabled
          ? <ResizeControls idPrefix="reduce" resize={resize} withHistory={withHistory} />
          : <p className={hint}>Off: the original dimensions are kept, and only format and quality reduce the size.</p>}
      </Panel>
    </div>
  );
}
