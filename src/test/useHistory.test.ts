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
});
