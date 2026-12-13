import type { EncodedFile } from '../hooks/useEncodedPreview';
import type { SizeUnit } from '../lib/fitToSize';
import { NumberField } from './NumberField';
import { field, fieldLabel, hint } from './styles';

export interface TargetSizeSettings {
  enabled: boolean;
  amount: number;
  unit: SizeUnit;
  onToggle: (enabled: boolean) => void;
  onAmountChange: (amount: number) => void;
  onUnitChange: (unit: SizeUnit) => void;
  /** The file made for this target, or null while one is being made. */
  file: EncodedFile | null;
}

/** Below this, the loss is plain to see, and fewer pixels would look better. */
const LOW_QUALITY = 30;

function status(file: EncodedFile | null): string {
  if (!file) return 'Finding the best quality…';
  if (!file.fits) return 'Too big even at the lowest quality. Choose smaller dimensions under Resize.';
  if ((file.quality ?? 100) < LOW_QUALITY) {
    return `Fits at ${file.quality}% quality, which loses detail. Smaller dimensions under Resize may look better.`;
  }
  return `Fits at ${file.quality}% quality.`;
}

export function TargetSize({ target, hasImage }: { target: TargetSizeSettings; hasImage: boolean }) {
  return (
    <div>
      <div className="flex items-end gap-2">
        <NumberField id="target-size" label="Keep Under" value={target.amount} onChange={target.onAmountChange} decimal />
        <div className="w-20 shrink-0">
          <label htmlFor="target-unit" className={fieldLabel}>Size Unit</label>
          <select id="target-unit" value={target.unit} onChange={(e) => target.onUnitChange(e.target.value as SizeUnit)} className={`${field} px-2`}>
            <option value="KB">KB</option>
            <option value="MB">MB</option>
          </select>
        </div>
      </div>
      {hasImage && <p role="status" className={`${hint} mt-1.5`}>{status(target.file)}</p>}
    </div>
  );
}
