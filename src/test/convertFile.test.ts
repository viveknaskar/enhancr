import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { convertFile, ConvertSettings } from '../lib/convertFile';
import { renderImage } from '../lib/renderImage';
import { encodeImage } from '../lib/encodeImage';

vi.mock('../lib/renderImage', () => ({ renderImage: vi.fn(() => ({ ctx: {}, pendingFilters: null })), fillBackground: vi.fn() }));
vi.mock('../lib/encodeImage', () => ({ encodeImage: vi.fn(async (_c, _m, q = 1) => new Blob([new Uint8Array(Math.round(q * 1000))])) }));

const settings: ConvertSettings = { mime: 'image/jpeg', quality: 0.9, resize: { enabled: false, by: 'percent', percent: 70, side: 2000 }, limit: null };
const file = (type = 'image/png') => new File(['x'], 'photo', { type });
const signal = new AbortController().signal;
let opens = true;

beforeEach(() => {
  opens = true;
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
  vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    setTimeout(() => (opens ? this.onload : this.onerror as () => void)?.call(this, new Event('x')), 0);
  });
  vi.spyOn(Image.prototype, 'naturalWidth', 'get').mockReturnValue(4000);
  vi.spyOn(Image.prototype, 'naturalHeight', 'get').mockReturnValue(3000);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('convertFile', () => {
  it('resizes and saves with the chosen format and quality, then lets go of the file', async () => {
    const blob = await convertFile(file(), { ...settings, resize: { ...settings.resize, enabled: true } }, signal);
    expect(blob.size).toBe(900);
    expect(vi.mocked(renderImage).mock.lastCall?.[2].resize).toMatchObject({ enabled: true, width: 70 });
    expect(vi.mocked(encodeImage).mock.lastCall?.[1]).toBe('image/jpeg');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
  });

  it('finds a quality under a size limit', async () => {
    const blob = await convertFile(file(), { ...settings, limit: { bytes: 500, label: '500 B' } }, signal);
    expect(blob.size).toBeLessThanOrEqual(500);
  });

  it('never makes a file of the same format larger than it was', async () => {
    const limit = { bytes: 900, label: '900 B' };
    const original = (type: string) => new File([new Uint8Array(400)], 'photo', { type });
    expect((await convertFile(original('image/jpeg'), { ...settings, limit }, signal)).size).toBeLessThanOrEqual(400);
    // Another format's size says nothing about how big a good copy should be.
    expect((await convertFile(original('image/heic'), { ...settings, limit }, signal)).size).toBeGreaterThan(400);
  });

  it('refuses to go over a limit that cannot be met', async () => {
    await expect(convertFile(file(), { ...settings, limit: { bytes: 5, label: '5 B' } }, signal))
      .rejects.toThrow('Can’t get under 5 B. Choose a smaller size under Resize.');
  });

  it('explains a file that does not open, naming Safari for TIFF', async () => {
    opens = false;
    await expect(convertFile(file(), settings, signal)).rejects.toThrow(/couldn’t be opened/);
    await expect(convertFile(file('image/tiff'), settings, signal)).rejects.toThrow(/Safari/);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
