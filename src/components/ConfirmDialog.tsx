import { useId, useLayoutEffect, useRef } from 'react';
import { primaryButton, secondaryButton } from './styles';

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before something that can't be undone. Show it by rendering it. */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  // Closing before it leaves the page returns focus to where it was.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-message`}
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-line bg-panel p-5 text-ink backdrop:bg-black/60"
    >
      <h2 id={`${id}-title`} className="text-base font-semibold">{title}</h2>
      <p id={`${id}-message`} className="mt-1.5 text-sm text-ink-2">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        {/* First, so it has focus and Return doesn't discard anything */}
        <button type="button" onClick={onCancel} className={secondaryButton}>Cancel</button>
        <button type="button" onClick={onConfirm} className={primaryButton}>{confirmLabel}</button>
      </div>
    </dialog>
  );
}
