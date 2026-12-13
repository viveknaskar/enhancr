import { Copy, Download, Redo2, Undo2 } from 'lucide-react';
import { primaryButton } from './styles';

interface Props {
  canUndo: boolean;
  canRedo: boolean;
  canSave: boolean;
  isProcessing: boolean;
  primaryLabel: string;
  onUndo: () => void;
  onRedo: () => void;
  onPrimary: () => void;
  /** Left out where copying isn't offered. */
  onCopy?: () => void;
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const shortcut = (keys: string) => (isMac ? keys.replace('Ctrl+', '⌘') : keys);

const iconButton = 'flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-raised disabled:text-ink-3 disabled:hover:bg-transparent disabled:cursor-not-allowed';

/**
 * Undo, Redo, Copy, and the primary action. In the header on wide screens; a bar
 * fixed to the bottom on narrow ones, within reach of a thumb.
 */
export function ActionBar({ canUndo, canRedo, canSave, isProcessing, primaryLabel, onUndo, onRedo, onPrimary, onCopy }: Props) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-1 border-t border-line bg-panel px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0">
      <button type="button" onClick={onUndo} disabled={!canUndo} aria-label="Undo" title={`Undo (${shortcut('Ctrl+Z')})`} className={iconButton}>
        <Undo2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" onClick={onRedo} disabled={!canRedo} aria-label="Redo" title={`Redo (${shortcut('Ctrl+Shift+Z')})`} className={iconButton}>
        <Redo2 className="h-4 w-4" aria-hidden="true" />
      </button>
      {onCopy && (
        <button type="button" onClick={onCopy} disabled={!canSave || isProcessing} aria-label="Copy Image" title={`Copy Image (${shortcut('Ctrl+C')})`} className={iconButton}>
          <Copy className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <button type="button" onClick={onPrimary} disabled={!canSave || isProcessing} className={`${primaryButton} ml-2 flex-1 lg:flex-none`}>
        <Download className="h-4 w-4" aria-hidden="true" />
        {isProcessing ? 'Preparing…' : primaryLabel}
      </button>
    </div>
  );
}
