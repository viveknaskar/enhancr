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

  const clear = useCallback(() => update({ past: [], future: [] }), [update]);

  return {
    push,
    undo,
    redo,
    clear,
    canUndo: state.current.past.length > 0,
    canRedo: state.current.future.length > 0,
  };
}
