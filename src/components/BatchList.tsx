import { Check, Image as ImageIcon, AlertTriangle, X } from 'lucide-react';
import type { BatchRow } from '../hooks/useBatch';
import { formatBytes } from '../lib/formatBytes';
import { secondaryButton } from './styles';

interface Props {
  rows: BatchRow[];
  running: boolean;
  /** How the last run ended. */
  message: string | null;
  isDragging: boolean;
  onAdd: () => void;
  onClear: () => void;
  onRemove: (id: string) => void;
  onCancel: () => void;
}

const ICON = 'h-4 w-4 shrink-0';

function Detail({ row }: { row: BatchRow }) {
  const size = formatBytes(row.file.size);
  if (row.status === 'failed') return <>{row.error}</>;
  if (row.status === 'done') return <>{size} → <span className="text-ink">{formatBytes(row.size)}</span></>;
  return <>{size}{row.status === 'working' && ', converting…'}</>;
}

/** The images open together. Takes the photo's place in the layout. */
export function BatchList({ rows, running, message, isDragging, onAdd, onClear, onRemove, onCancel }: Props) {
  const total = formatBytes(rows.reduce((sum, row) => sum + row.file.size, 0));
  const finished = rows.filter((row) => row.status === 'done' || row.status === 'failed').length;

  // The button goes away with its row, so move focus to a neighbour first.
  const remove = (id: string, li: HTMLElement | null) => {
    const neighbour = li?.nextElementSibling ?? li?.previousElementSibling;
    neighbour?.querySelector('button')?.focus();
    onRemove(id);
  };

  return (
    <div className={`flex max-h-[55svh] flex-col rounded-xl border bg-panel lg:h-full lg:max-h-none ${isDragging ? 'border-accent' : 'border-transparent'}`}>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2.5">
        <p className="mr-auto text-sm tabular-nums text-ink">{rows.length} {rows.length === 1 ? 'image' : 'images'}, {total}</p>
        <button type="button" onClick={onAdd} disabled={running} className={secondaryButton}>Add…</button>
        <button type="button" onClick={onClear} disabled={running} className={secondaryButton}>Clear</button>
      </div>

      <ul aria-label="Images" className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4">
        {rows.map((row) => (
          <li key={row.id} className="flex min-h-14 items-center gap-3 py-2">
            {row.thumbnail
              ? <img src={row.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" />
              : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-field"><ImageIcon className="h-4 w-4 text-ink-3" aria-hidden="true" /></span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink" title={row.file.name}>{row.file.name}</p>
              <p className="text-xs tabular-nums text-ink-2"><Detail row={row} /></p>
            </div>
            {row.status === 'done' && <Check className={`${ICON} text-accent`} role="img" aria-label="Converted" />}
            {row.status === 'failed' && <AlertTriangle className={`${ICON} text-[var(--warm-to)]`} role="img" aria-label="Not converted" />}
            {!running && (
              <button
                type="button"
                onClick={(e) => remove(row.id, e.currentTarget.closest('li'))}
                aria-label={`Remove ${row.file.name}`}
                title="Remove"
                className="-mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-2 hover:bg-raised hover:text-ink coarse:w-11"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {running && (
        <div className="flex shrink-0 items-center gap-3 border-t border-line px-4 py-2.5">
          <div
            role="progressbar"
            aria-label="Converting images"
            aria-valuemin={0}
            aria-valuemax={rows.length}
            aria-valuenow={finished}
            aria-valuetext={`${finished} of ${rows.length}`}
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised"
          >
            <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(finished / rows.length) * 100}%` }} />
          </div>
          <span className="text-xs tabular-nums text-ink-2">{finished} of {rows.length}</span>
          <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        </div>
      )}
      {/* Always present, so screen readers announce the message when it arrives */}
      <p role="status" className={message ? 'shrink-0 border-t border-line px-4 py-3 text-sm text-ink' : 'sr-only'}>{message}</p>
    </div>
  );
}
