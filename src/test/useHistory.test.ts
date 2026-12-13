import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useHistory } from '../hooks/useHistory';

describe('useHistory', () => {
  it('undoes one edit at a time and redoes back to the latest state', () => {
    const { result } = renderHook(() => useHistory<string>());
    // Each push records the state as it was just before an edit: a → b → c
    act(() => result.current.push('a'));
    act(() => result.current.push('b'));
    let live: string | null = 'c';
    const seen: (string | null)[] = [];
    act(() => { live = result.current.undo(live!); }); seen.push(live);
    act(() => { live = result.current.undo(live!); }); seen.push(live);
    act(() => { live = result.current.redo(live!); }); seen.push(live);
    act(() => { live = result.current.redo(live!); }); seen.push(live);
    expect(seen).toEqual(['b', 'a', 'b', 'c']);
    expect(result.current.canRedo).toBe(false);
  });

  it('returns null when there is nothing to undo or redo', () => {
    const { result } = renderHook(() => useHistory<string>());
    expect(result.current.undo('a')).toBeNull();
    expect(result.current.redo('a')).toBeNull();
  });

  it('drops the redo steps after a new edit', () => {
    const { result } = renderHook(() => useHistory<string>());
    act(() => result.current.push('a'));
    act(() => { result.current.undo('b'); });
    act(() => result.current.push('a'));
    expect(result.current.canRedo).toBe(false);
  });

  it('clear removes every step', () => {
    const { result } = renderHook(() => useHistory<string>());
    act(() => result.current.push('a'));
    act(() => result.current.clear());
    expect(result.current.canUndo).toBe(false);
  });

  it('knows whether there are edits that have not been saved', () => {
    const { result } = renderHook(() => useHistory<{ v: number }>());
    expect(result.current.hasUnsaved).toBe(false);
    act(() => result.current.push({ v: 0 }));
    expect(result.current.hasUnsaved).toBe(true);
    act(() => result.current.startSave()());
    expect(result.current.hasUnsaved).toBe(false);
    act(() => result.current.push({ v: 1 }));
    expect(result.current.hasUnsaved).toBe(true);
    act(() => { result.current.undo({ v: 2 }); });
    expect(result.current.hasUnsaved).toBe(false);
  });

  it('keeps an edit made during a save as unsaved', () => {
    const { result } = renderHook(() => useHistory<{ v: number }>());
    act(() => result.current.push({ v: 0 }));
    const finish = result.current.startSave();
    act(() => result.current.push({ v: 1 }));
    act(() => finish());
    expect(result.current.hasUnsaved).toBe(true);
  });

  it('has nothing unsaved once every edit is undone', () => {
    const { result } = renderHook(() => useHistory<{ v: number }>());
    act(() => result.current.push({ v: 0 }));
    act(() => { result.current.undo({ v: 1 }); });
    expect(result.current.hasUnsaved).toBe(false);
  });
});
