import { describe, it, expect, vi } from 'vitest';
import { fitToSize, targetBytes } from '../lib/fitToSize';

/** An encoder whose file grows by `perPoint` bytes for each point of quality. */
const encoder = (perPoint: number, base = 0) =>
  vi.fn(async (quality: number) => new Blob([new Uint8Array(base + quality * perPoint)]));

describe('fitToSize', () => {
  it('finds the highest quality that fits, or one that nearly fills the limit', async () => {
    const result = await fitToSize(encoder(1000), 60_500);
    expect(result.fits).toBe(true);
    expect(result.blob.size).toBeLessThanOrEqual(60_500);
    expect(result.blob.size).toBeGreaterThan(60_500 * 0.9);
    expect(result.blob.size).toBe(result.quality * 1000);
  });

  it('stops at 95%, past which files grow with nothing to see for it', async () => {
    const encode = encoder(10);
    const result = await fitToSize(encode, 500_000);
    expect(result).toMatchObject({ quality: 95, fits: true });
    expect(encode.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it('needs few tries for sizes that grow the way real photos do', async () => {
    for (const limit of [80_000, 200_000, 500_000, 1_200_000]) {
      // A modelled curve: sizes climb slowly, then steeply towards the top.
      const encode = vi.fn(async (q: number) => new Blob([new Uint8Array(Math.round(30_000 * Math.exp(q / 25) + 800 * q))]));
      const result = await fitToSize(encode, limit);
      expect(result.fits).toBe(true);
      expect(result.blob.size).toBeGreaterThan(limit * 0.9);
      expect(encode.mock.calls.length).toBeLessThanOrEqual(4);
    }
  });

  it('returns the smallest file, marked as too big, when nothing fits', async () => {
    const result = await fitToSize(encoder(100, 9000), 5000);
    expect(result).toMatchObject({ quality: 1, fits: false });
    expect(result.blob.size).toBe(9100);
  });

  it('fits at exactly the limit, and tries few encodes', async () => {
    const encode = encoder(1000);
    expect(await fitToSize(encode, 1000)).toMatchObject({ quality: 1, fits: true });
    expect(encode.mock.calls.length).toBeLessThanOrEqual(9);
  });

  it('stops once the result is no longer wanted', async () => {
    const abort = new AbortController();
    const encode = vi.fn(async () => { abort.abort(); return new Blob([new Uint8Array(100)]); });
    await expect(fitToSize(encode, 10, abort.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(encode).toHaveBeenCalledTimes(1);
  });
});

describe('targetBytes', () => {
  it('counts in thousands, so a file passes whichever way a form counts', () => {
    expect(targetBytes(500, 'KB')).toBe(500_000);
    expect(targetBytes(1.5, 'MB')).toBe(1_500_000);
  });
});
