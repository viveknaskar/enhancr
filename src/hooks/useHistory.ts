import { useRef, useState, useCallback } from 'react';

interface HistoryState<T> {
  past: T[];
  future: T[];
}

/**
 * Undo/redo stack. The live state belongs to the caller, so `undo` and `redo`
 * take it as an argument and store it for the opposite direction.
 */
export function useHistory<T>() {
  const state = useRef<HistoryState<T>>({ past: [], future: [] });
  // The last edit included in a save; null before any.
  const saved = useRef<T | null>(null);
  const [, rerender] = useState(0);

  const update = useCallback((next: HistoryState<T>) => {
    state.current = next;
    rerender((n) => n + 1);
  }, []);

  /** Record the state as it is just before an edit. */
  const push = useCallback((beforeEdit: T) => {
    update({ past: [...state.current.past, beforeEdit], future: [] });
  }, [update]);

  const undo = useCallback((live: T): T | null => {
    const { past, future } = state.current;
    if (past.length === 0) return null;
    update({ past: past.slice(0, -1), future: [live, ...future] });
    return past[past.length - 1];
  }, [update]);

  const redo = useCallback((live: T): T | null => {
    const { past, future } = state.current;
    if (future.length === 0) return null;
    update({ past: [...past, live], future: future.slice(1) });
    return future[0];
  }, [update]);

  const clear = useCallback(() => {
    saved.current = null;
    update({ past: [], future: [] });
  }, [update]);

  /** Call when a save begins, then call what it returns once saved. Edits made in between stay unsaved. */
  const startSave = useCallback(() => {
    const { past } = state.current;
    const latest = past[past.length - 1] ?? null;
    return () => {
      saved.current = latest;
      rerender((n) => n + 1);
    };
  }, []);

  const { past, future } = state.current;

  return {
    push,
    undo,
    redo,
    clear,
    startSave,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    hasUnsaved: past.length > 0 && past[past.length - 1] !== saved.current,
  };
}
