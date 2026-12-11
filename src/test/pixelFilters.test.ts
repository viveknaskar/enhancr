import { describe, it, expect } from 'vitest';
import { applyFilters, medianDenoise } from '../lib/pixelFilters';
import { FILTER_DEFAULTS, FilterState } from '../types';

function image(pixels: number[][], width = pixels.length) {
  return { data: new Uint8ClampedArray(pixels.flatMap((p) => [...p, 255])), width, height: pixels.length / width };
}
const rgb = (img: { data: Uint8ClampedArray }, i: number) => [...img.data.slice(i * 4, i * 4 + 3)];
const run = (pixels: number[][], f: Partial<FilterState>, width?: number) => {
  const img = image(pixels, width);
  applyFilters(img.data, img.width, img.height, { ...FILTER_DEFAULTS, ...f });
  return img;
};

describe('applyFilters', () => {
  it('leaves pixels alone at the defaults', () => {
    expect(rgb(run([[12, 120, 240]], {}), 0)).toEqual([12, 120, 240]);
  });

  it('scales channels for brightness and clamps at white', () => {
    expect(rgb(run([[100, 200, 0]], { brightness: 150 }), 0)).toEqual([150, 255, 0]);
  });

  it('stretches around the midpoint for contrast', () => {
    const [r, g, b] = rgb(run([[64, 128, 191]], { contrast: 200 }), 0);
    expect(r).toBeLessThanOrEqual(1);
    expect(Math.abs(g - 128.5)).toBeLessThanOrEqual(1);
    expect(b).toBeGreaterThanOrEqual(254);
  });

  it('matches the CSS matrices for saturate, sepia, and grayscale', () => {
    expect(rgb(run([[255, 0, 0]], { saturation: 0 }), 0)).toEqual([54, 54, 54]);
    expect(rgb(run([[100, 100, 100]], { sepia: 100 }), 0)).toEqual([135, 120, 94]);
    expect(rgb(run([[255, 0, 0]], { grayscale: 100 }), 0)).toEqual([54, 54, 54]);
  });

  it('sharpens in linear light, as SVG filters do', () => {
    // A flat 100 | 150 edge, matching what Chrome's canvas filter produces.
    const row = [100, 100, 100, 150, 150, 150].map((v) => [v, v, v]);
    const out = run([...row, ...row, ...row], { sharpen: 1 }, 6);
    expect(rgb(out, 6 + 2)[0]).toBeLessThanOrEqual(1);
    expect(Math.abs(rgb(out, 6 + 3)[0] - 185)).toBeLessThanOrEqual(1);
    expect(rgb(out, 6 + 0)[0]).toBe(100);
  });

  it('keeps flat areas flat when blurring and softens edges', () => {
    const row = [...Array(20)].map((_, i) => (i < 10 ? [0, 0, 0] : [200, 200, 200]));
    const out = run(Array(20).fill(row).flat(), { blur: 2 }, 20);
    const at = (x: number) => rgb(out, 10 * 20 + x)[0];
    expect(at(10)).toBeGreaterThan(60);
    expect(at(10)).toBeLessThan(160);
    expect(at(3)).toBe(0);
  });
});

describe('medianDenoise', () => {
  it('removes a single bright speck', () => {
    const pixels = Array(9).fill([50, 50, 50]);
    pixels[4] = [255, 255, 255];
    const img = image(pixels, 3);
    medianDenoise(img.data, 3, 3, 1);
    expect(rgb(img, 4)).toEqual([50, 50, 50]);
  });

  describe('temperature and tones', () => {
    const grey = (v: number) => new Uint8ClampedArray([v, v, v, 255]);
    const run = (data: Uint8ClampedArray, f: Partial<typeof FILTER_DEFAULTS>) => { applyFilters(data, 1, 1, { ...FILTER_DEFAULTS, ...f }); return Array.from(data); };

    it('warms a grey by raising red and lowering blue', () => {
      const [r, g, b] = run(grey(128), { temperature: 100 });
      expect(r).toBeGreaterThan(135);
      expect(g).toBe(128);
      expect(b).toBeLessThan(121);
    });

    it('lifts shadows and leaves white alone', () => {
      expect(run(grey(85), { shadows: 100 })[0]).toBeGreaterThan(115);
      expect(run(grey(255), { shadows: 100 })[0]).toBe(255);
      expect(run(grey(170), { highlights: -100 })[0]).toBeLessThan(140);
    });
  });
});
