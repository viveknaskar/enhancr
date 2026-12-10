import { describe, it, expect } from 'vitest';
import { layoutImage } from '../lib/renderImage';
import { DEFAULT_CROP, ResizeState } from '../types';

const size = { w: 1200, h: 800 };
const off: ResizeState = { enabled: false, width: 0, height: 0, unit: 'px', mode: 'fit', lockAspect: true };

describe('layoutImage', () => {
  it('draws the whole image at full size by default', () => {
    expect(layoutImage(size, { crop: DEFAULT_CROP, resize: off, rotation: 0 })).toEqual({
      src: { x: 0, y: 0, w: 1200, h: 800 }, out: { w: 1200, h: 800 }, canvas: { w: 1200, h: 800 },
    });
  });

  it('takes the cropped region and swaps the canvas for a 90° turn', () => {
    const layout = layoutImage(size, { crop: { x: 0.5, y: 0, w: 0.5, h: 0.25 }, resize: off, rotation: 90 });
    expect(layout).toEqual({
      src: { x: 600, y: 0, w: 600, h: 200 }, out: { w: 600, h: 200 }, canvas: { w: 200, h: 600 },
    });
  });

  it('applies a percentage resize', () => {
    const resize: ResizeState = { ...off, enabled: true, unit: '%', width: 50, height: 25 };
    expect(layoutImage(size, { crop: DEFAULT_CROP, resize, rotation: 0 }).out).toEqual({ w: 600, h: 200 });
  });

  it.each([
    ['fit',     { x: 0, y: 0, w: 1200, h: 800 },  { w: 300, h: 200 }],
    ['stretch', { x: 0, y: 0, w: 1200, h: 800 },  { w: 300, h: 300 }],
    ['crop',    { x: 200, y: 0, w: 800, h: 800 }, { w: 300, h: 300 }],
  ] as const)('resizes to 300 × 300 px with %s', (mode, src, out) => {
    const resize: ResizeState = { ...off, enabled: true, width: 300, height: 300, mode };
    expect(layoutImage(size, { crop: DEFAULT_CROP, resize, rotation: 0 })).toMatchObject({ src, out });
  });

  it('never returns an empty canvas', () => {
    const resize: ResizeState = { ...off, enabled: true, unit: '%', width: 0, height: 0 };
    expect(layoutImage(size, { crop: DEFAULT_CROP, resize, rotation: 0 }).canvas).toEqual({ w: 1, h: 1 });
  });
});
