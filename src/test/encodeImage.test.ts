import { describe, it, expect, vi, beforeEach } from 'vitest';
import { encodeImage } from '../lib/encodeImage';
import { canEncode } from '../lib/encodeSupport';
import { encodeAvif } from '../lib/avifEncoder';

vi.mock('../lib/encodeSupport', () => ({ canEncode: vi.fn() }));
vi.mock('../lib/avifEncoder', () => ({ encodeAvif: vi.fn() }));

const canvas = (blob: Blob | null = new Blob(['x'])) => {
  const toBlob = vi.fn((done: BlobCallback) => done(blob));
  return { toBlob } as unknown as HTMLCanvasElement & { toBlob: typeof toBlob };
};

beforeEach(() => { vi.mocked(canEncode).mockReset(); vi.mocked(encodeAvif).mockReset(); });

describe('encodeImage', () => {
  it('lets the browser save formats it supports', async () => {
    vi.mocked(canEncode).mockReturnValue(true);
    const c = canvas();
    await encodeImage(c, 'image/avif', 0.7);
    expect(c.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/avif', 0.7);
    expect(encodeAvif).not.toHaveBeenCalled();
  });

  it('uses the bundled encoder for AVIF where the browser cannot save it', async () => {
    vi.mocked(canEncode).mockReturnValue(false);
    const avif = new Blob(['avif'], { type: 'image/avif' });
    vi.mocked(encodeAvif).mockResolvedValue(avif);
    const c = canvas();
    const signal = new AbortController().signal;
    await expect(encodeImage(c, 'image/avif', 0.7, signal)).resolves.toBe(avif);
    expect(encodeAvif).toHaveBeenCalledWith(c, 0.7, signal);
    expect(c.toBlob).not.toHaveBeenCalled();
  });

  it('explains when the browser cannot save a format', async () => {
    vi.mocked(canEncode).mockReturnValue(true);
    await expect(encodeImage(canvas(null), 'image/webp')).rejects.toThrow(/couldn’t save this format/);
  });
});
