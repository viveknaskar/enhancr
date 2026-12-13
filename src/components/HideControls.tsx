import type { HideStyle } from '../types';
import { HIDE_STYLE_LABELS } from '../lib/hideStyles';
import { Segmented } from './Segmented';
import { hint, primaryButton, secondaryButton } from './styles';

export interface HideSettings {
  active: boolean;
  canEnter: boolean;
  hasSelection: boolean;
  style: HideStyle;
  onEnter: () => void;
  onStyleChange: (style: HideStyle) => void;
  onAdd: () => void;
  onRemove: () => void;
  onApply: () => void;
  onCancel: () => void;
}

const STYLES = (['cover', 'pixelate', 'blur'] as const).map((value) => ({ value, label: HIDE_STYLE_LABELS[value] }));

export function HideControls({ hide }: { hide: HideSettings }) {
  return (
    <div className="space-y-3">
      <p className={hint}>Drag on the photo to hide an area. Select a box to move, resize, or change it.</p>
      <div>
        <Segmented label="Style" options={STYLES} value={hide.style} onChange={hide.onStyleChange} />
        <p className={`${hint} mt-1.5`}>
          {hide.style === 'cover'
            ? 'Best for text and numbers. Nothing is left underneath.'
            : 'Best for faces. Text can sometimes be worked out, so use Cover for that.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={hide.onAdd} className={secondaryButton}>Add Box</button>
        <button type="button" onClick={hide.onRemove} disabled={!hide.hasSelection} className={secondaryButton}>Remove Box</button>
        <button type="button" onClick={hide.onCancel} className={secondaryButton}>Cancel</button>
        <button type="button" onClick={hide.onApply} className={primaryButton}>Done</button>
      </div>
    </div>
  );
}
