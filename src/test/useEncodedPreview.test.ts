import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useEncodedPreview } from '../hooks/useEncodedPreview';

/** A stand-in canvas whose encoded file is `bytes` long. */
const canvas = (bytes: number) => {
  const toBlob = vi.fn((done: BlobCallback, type?: string) => done(new Blob([new Uint8Array(bytes)], { type })));
  return { toBlob } as unknown as HTMLCanvasElement & { toBlob: typeof toBlob };
};

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(400); });

let made = 0;
beforeEach(() => {
  vi.useFakeTimers();
  made = 0;
  URL.createObjectURL = vi.fn(() => `blob:preview-${++made}`);
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.useRealTimers());

describe('useEncodedPreview', () => {
  it('encodes after a pause and reports the file and its size', async () => {
    const c = canvas(1234);
    const render = vi.fn(async () => c);
    const { result } = renderHook(() => useEncodedPreview({ enabled: true, render, mime: 'image/jpeg', quality: 0.6 }));
    expect(render).not.toHaveBeenCalled();
    await settle();
    expect(c.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.6);
    expect(result.current).toMatchObject({ size: 1234, url: 'blob:preview-1' });
  });

  it('does nothing while turned off', async () => {
    const render = vi.fn(async () => canvas(10));
    const { result } = renderHook(() => useEncodedPreview({ enabled: false, render, mime: 'image/png' }));
    await settle();
    expect(render).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ size: null, url: null });
  });

  it('keeps the last result until the new one is ready, then releases it', async () => {
    let bytes = 100;
    const render = vi.fn(async () => canvas(bytes));
    const { result, rerender } = renderHook(({ quality }) => useEncodedPreview({ enabled: true, render, mime: 'image/jpeg', quality }), { initialProps: { quality: 0.9 } });
    await settle();
    bytes = 40;
    rerender({ quality: 0.3 });
    expect(result.current).toMatchObject({ size: 100, url: 'blob:preview-1' });
    await settle();
    expect(result.current).toMatchObject({ size: 40, url: 'blob:preview-2' });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
  });

  it('ignores a slow result that settings have already replaced', async () => {
    const pending: ((c: HTMLCanvasElement) => void)[] = [];
    const render = vi.fn(() => new Promise<HTMLCanvasElement>((resolve) => pending.push(resolve)));
    const { result, rerender } = renderHook(({ quality }) => useEncodedPreview({ enabled: true, render, mime: 'image/jpeg', quality }), { initialProps: { quality: 0.9 } });
    await settle();
    rerender({ quality: 0.3 });
    await settle();
    await act(async () => { pending[1](canvas(40)); });
    await act(async () => { pending[0](canvas(900)); });
    expect(result.current.size).toBe(40);
  });

  it('releases the file when turned off or unmounted', async () => {
    const render = vi.fn(async () => canvas(10));
    const { result, rerender, unmount } = renderHook(({ enabled }) => useEncodedPreview({ enabled, render, mime: 'image/png' }), { initialProps: { enabled: true } });
    await settle();
    rerender({ enabled: false });
    expect(result.current).toMatchObject({ size: null, url: null });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-1');
    rerender({ enabled: true });
    await settle();
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview-2');
  });

  it('encodes with the given encoder, and cancels a result settings have replaced', async () => {
    const signals: AbortSignal[] = [];
    const encode = vi.fn(async (_c: HTMLCanvasElement, _m: string, _q: number | undefined, signal: AbortSignal) => {
      signals.push(signal);
      return { blob: new Blob([new Uint8Array(7)], { type: 'image/avif' }), quality: 50 };
    });
    const render = vi.fn(async () => canvas(1));
    const { result, rerender } = renderHook(({ quality }) => useEncodedPreview({ enabled: true, render, mime: 'image/avif', quality, encode }), { initialProps: { quality: 0.5 } });
    await settle();
    expect(encode).toHaveBeenCalledWith(expect.anything(), 'image/avif', 0.5, expect.any(AbortSignal));
    expect(result.current.size).toBe(7);
    rerender({ quality: 0.4 });
    expect(signals[0].aborted).toBe(true);
  });

  it('offers the file for download only while it matches the settings', async () => {
    const render = vi.fn(async () => canvas(10));
    const { result, rerender } = renderHook(({ quality }) => useEncodedPreview({ enabled: true, render, mime: 'image/jpeg', quality }), { initialProps: { quality: 0.9 } });
    expect(result.current.file).toBeNull();
    await settle();
    expect(result.current.file?.blob.size).toBe(10);
    rerender({ quality: 0.3 });
    expect(result.current.file).toBeNull();
    expect(result.current.size).toBe(10);
    await settle();
    expect(result.current.file).not.toBeNull();
  });
});
