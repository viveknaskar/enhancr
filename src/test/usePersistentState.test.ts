import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePersistentState } from '../hooks/usePersistentState';

const isNumber = (value: unknown): value is number => typeof value === 'number';
const hook = () => renderHook(() => usePersistentState('test', 5, isNumber));

afterEach(() => { vi.restoreAllMocks(); });

describe('usePersistentState', () => {
  it('brings back the last value on the next visit', () => {
    const first = hook();
    expect(first.result.current[0]).toBe(5);
    act(() => first.result.current[1](8));
    first.unmount();
    expect(hook().result.current[0]).toBe(8);
  });

  it.each(['"text"', '{broken', 'null'])('uses the default when what was saved is %s', (saved) => {
    localStorage.setItem('enhancr:test', saved);
    expect(hook().result.current[0]).toBe(5);
  });

  it('still works for the visit when the browser blocks storage', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    const { result } = hook();
    act(() => result.current[1](8));
    expect(result.current[0]).toBe(8);
  });
});
