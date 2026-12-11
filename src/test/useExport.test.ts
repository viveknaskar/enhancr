import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useExport } from '../hooks/useExport';

describe('useExport', () => {
  it('saves AVIF with its own type and extension', () => {
    const { result } = renderHook(() => useExport('image/jpeg', 'convert'));
    act(() => result.current.setFormat('avif'));
    expect(result.current.getMimeType()).toBe('image/avif');
    expect(result.current.getExtension()).toBe('avif');
  });

  it('keeps transparency as PNG in Auto', () => {
    const { result } = renderHook(() => useExport('image/png', 'edit'));
    expect(result.current.getMimeType()).toBe('image/png');
  });
});
