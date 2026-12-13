import { describe, it, expect } from 'vitest';
import { pixelRect, scramble } from '../lib/hideAreas';
import { dragArea, drawArea } from '../lib/areaDrag';

/** Black and white stripes, two pixels wide: detail that must not survive. */
function stripes(w: number, h: number, alpha = 255) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) px.set([...Array(3).fill((i % w) % 4 < 2 ? 0 : 255), alpha], i * 4);
  return px;
}
const spread = (px: Uint8ClampedArray) => {
  const reds = px.filter((_, i) => i % 4 === 0);
  return Math.max(...reds) - Math.min(...reds);
};

describe('scramble', () => {
  it.each(['pixelate', 'blur'] as const)('leaves no fine detail with %s, whatever the shape', (style) => {
    for (const [w, h] of [[160, 160], [160, 12], [12, 160], [64, 48]]) {
      const px = stripes(w, h);
      scramble(px, w, h, style);
      expect(spread(px)).toBeLessThan(70);
    }
  });

  it('pixelates in large blocks of one colour each', () => {
    const px = new Uint8ClampedArray(80 * 80 * 4).map((_, i) => (i % 4 === 3 ? 255 : ((i / 4) | 0) % 80));
    scramble(px, 80, 80, 'pixelate');
    const row = Array.from({ length: 80 }, (_, x) => px[x * 4]);
    expect(new Set(row).size).toBe(8);
    expect(new Set(row.slice(0, 10)).size).toBe(1);
  });

  it('blurs smoothly, keeping the overall colours', () => {
    const px = new Uint8ClampedArray(80 * 80 * 4).map((_, i) => (i % 4 === 3 ? 255 : (((i / 4) | 0) % 80) * 3));
    scramble(px, 80, 80, 'blur');
    const row = Array.from({ length: 80 }, (_, x) => px[x * 4]);
    expect(row[70] - row[10]).toBeGreaterThan(100);
    for (let x = 1; x < 80; x += 1) expect(Math.abs(row[x] - row[x - 1])).toBeLessThan(12);
  });

  it('does not let invisible pixels tint visible ones', () => {
    const px = new Uint8ClampedArray([255, 0, 0, 0, 0, 0, 255, 255]);
    scramble(px, 2, 1, 'blur');
    expect(px[0]).toBe(0);
    expect(px[6]).toBe(255);
  });

  it('copes with a single pixel', () => {
    const px = new Uint8ClampedArray([9, 8, 7, 255]);
    scramble(px, 1, 1, 'blur');
    expect([...px]).toEqual([9, 8, 7, 255]);
  });
});

describe('pixelRect', () => {
  it('rounds outwards, so no edge of the area is left showing', () => {
    expect(pixelRect({ x: 0.101, y: 0.101, w: 0.1, h: 0.1 }, 100, 100)).toEqual({ x: 10, y: 10, w: 11, h: 11 });
  });

  it('stays inside the image and is never empty', () => {
    expect(pixelRect({ x: 0.95, y: 0, w: 0.05, h: 1 }, 10, 10)).toEqual({ x: 9, y: 0, w: 1, h: 10 });
    expect(pixelRect({ x: 1, y: 1, w: 0, h: 0 }, 10, 10)).toEqual({ x: 9, y: 9, w: 1, h: 1 });
  });
});

describe('dragging an area', () => {
  const start = { x: 0.4, y: 0.4, w: 0.2, h: 0.2 };
  const close = (a: object, b: Record<string, number>) => Object.entries(b).forEach(([k, v]) => expect((a as Record<string, number>)[k]).toBeCloseTo(v));

  it('is drawn in any direction, up to the edge of the photo', () => {
    close(drawArea({ x: 0.5, y: 0.5 }, { x: 0.2, y: 0.7 }), { x: 0.2, y: 0.5, w: 0.3, h: 0.2 });
    close(drawArea({ x: 0.5, y: 0.5 }, { x: 1.4, y: -1 }), { x: 0.5, y: 0, w: 0.5, h: 0.5 });
  });

  it('moves without changing size or leaving the photo', () => {
    close(dragArea('move', start, 0.1, -0.1), { x: 0.5, y: 0.3, w: 0.2, h: 0.2 });
    close(dragArea('move', start, 5, -5), { x: 0.8, y: 0, w: 0.2, h: 0.2 });
  });

  it('resizes from a corner, keeping the opposite corner still', () => {
    close(dragArea('nw', start, -0.1, 0.1), { x: 0.3, y: 0.5, w: 0.3, h: 0.1 });
    close(dragArea('se', start, 5, 5), { x: 0.4, y: 0.4, w: 0.6, h: 0.6 });
    const tiny = dragArea('nw', start, 5, 5);
    expect(tiny.w).toBeGreaterThan(0);
    expect(tiny.x + tiny.w).toBeCloseTo(0.6);
  });
});
