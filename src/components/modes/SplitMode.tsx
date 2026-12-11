import { ExportFormat } from '../../types';
import { ExportFields, ExportSettings } from '../ExportFields';
import { Panel } from '../Panel';
import { Segmented } from '../Segmented';
import { field, fieldLabel, hint } from '../styles';

export type SplitDirection = 'vertical' | 'horizontal' | 'grid';

const DIRECTIONS: { value: SplitDirection; label: string }[] = [
  { value: 'vertical', label: 'Columns' },
  { value: 'horizontal', label: 'Rows' },
  { value: 'grid', label: 'Grid' },
];

const FORMATS: ExportFormat[] = ['png', 'jpg', 'webp'];
export const MAX_PIECES_PER_SIDE = 12;

interface Props {
  splitDirection: SplitDirection;
  setSplitDirection: (d: SplitDirection) => void;
  splitColumns: number;
  setSplitColumns: (v: number) => void;
  splitRows: number;
  setSplitRows: (v: number) => void;
  exportSettings: ExportSettings;
  /** Whether this browser can save AVIF. */
  canSaveAvif: boolean;
}

function CountField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex-1">
      <label htmlFor={id} className={fieldLabel}>{label}</label>
      <input
        id={id}
        type="number"
        min={2}
        max={MAX_PIECES_PER_SIDE}
        value={value}
        onChange={(e) => onChange(Math.min(MAX_PIECES_PER_SIDE, Math.max(2, Number(e.target.value) || 2)))}
        className={field}
      />
    </div>
  );
}

export function SplitMode({
  splitDirection, setSplitDirection, splitColumns, setSplitColumns, splitRows, setSplitRows, exportSettings, canSaveAvif,
}: Props) {
  return (
    <Panel title="Split">
      <p className={`${hint} mb-4`}>Cut the edited image into equal pieces, downloaded together as one ZIP file.</p>
      <div className="space-y-4">
        <div>
          <p className={fieldLabel}>Cut Into</p>
          <Segmented label="Cut Into" options={DIRECTIONS} value={splitDirection} onChange={setSplitDirection} />
        </div>
        <div className="flex gap-2">
          {splitDirection !== 'horizontal' && (
            <CountField id="split-columns" label="Columns" value={splitColumns} onChange={setSplitColumns} />
          )}
          {splitDirection !== 'vertical' && (
            <CountField id="split-rows" label="Rows" value={splitRows} onChange={setSplitRows} />
          )}
        </div>
        <p className={hint}>Up to {MAX_PIECES_PER_SIDE} per side.</p>
        <ExportFields idPrefix="split" formats={canSaveAvif ? [...FORMATS, 'avif'] : FORMATS} settings={exportSettings} fileNamePlaceholder="split-image" />
      </div>
    </Panel>
  );
}
