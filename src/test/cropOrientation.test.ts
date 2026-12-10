import { describe, it, expect } from 'vitest';
import { cropToView, cropFromView } from '../lib/cropOrientation';

// Left edge strip, top half: easy to follow through a turn.
const crop = { x: 0, y: 0, w: 0.25, h: 0.5 };

describe('cropToView', () => {
  it.each([
    ['no change',            { rotation: 0,   flipH: false, flipV: false }, { x: 0,    y: 0,    w: 0.25, h: 0.5 }],
    ['rotated 90°',          { rotation: 90,  flipH: false, flipV: false }, { x: 0.5,  y: 0,    w: 0.5,  h: 0.25 }],
    ['rotated 180°',         { rotation: 180, flipH: false, flipV: false }, { x: 0.75, y: 0.5,  w: 0.25, h: 0.5 }],
    ['rotated 270°',         { rotation: 270, flipH: false, flipV: false }, { x: 0,    y: 0.75, w: 0.5,  h: 0.25 }],
    ['flipped horizontally', { rotation: 0,   flipH: true,  flipV: false }, { x: 0.75, y: 0,    w: 0.25, h: 0.5 }],
    ['flipped vertically',   { rotation: 0,   flipH: false, flipV: true  }, { x: 0,    y: 0.5,  w: 0.25, h: 0.5 }],
    ['flipped then rotated', { rotation: 90,  flipH: true,  flipV: false }, { x: 0.5,  y: 0.75, w: 0.5,  h: 0.25 }],
  ])('%s', (_name, orientation, expected) => {
    expect(cropToView(crop, orientation)).toEqual(expected);
    expect(cropFromView(expected, orientation)).toEqual(crop);
  });
});
