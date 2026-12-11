import { describe, it, expect, vi, afterEach } from 'vitest';
import { canEncode } from '../lib/encodeSupport';

afterEach(() => { vi.restoreAllMocks(); });

describe('canEncode', () => {
  it('is true when the canvas really saves that format', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/avif;base64,AAAA');
    expect(canEncode('image/avif')).toBe(true);
  });

  it('is false when the canvas quietly saves a PNG instead', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AAAA');
    expect(canEncode('image/avif')).toBe(false);
  });

  it('is false when the canvas refuses', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => { throw new Error('tainted'); });
    expect(canEncode('image/avif')).toBe(false);
  });
});
