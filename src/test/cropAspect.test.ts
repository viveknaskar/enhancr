import { describe, it, expect } from 'vitest';
import { fitAspect, lockAspect } from '../lib/cropAspect';
import type { CropRect } from '../types';

const MIN = 0.02;
const near = (actual: CropRect, expected: CropRect) => {
  for (const key of ['x', 'y', 'w', 'h'] as const) expect(actual[key]).toBeCloseTo(expected[key], 6);
};

describe('fitAspect', () => {
  it('takes the largest area of the ratio inside the selection, centred', () => {
    near(fitAspect({ x: 0, y: 0, w: 1, h: 1 }, 2), { x: 0, y: 0.25, w: 1, h: 0.5 });
    near(fitAspect({ x: 0.2, y: 0.2, w: 0.4, h: 0.6 }, 1), { x: 0.2, y: 0.3, w: 0.4, h: 0.4 });
  });

  it('leaves a selection that already has the ratio alone', () => {
    near(fitAspect({ x: 0.1, y: 0.1, w: 0.5, h: 0.5 }, 1), { x: 0.1, y: 0.1, w: 0.5, h: 0.5 });
  });
});

describe('lockAspect', () => {
  it('grows from the opposite corner, following the axis dragged further', () => {
    near(lockAspect({ x: 0, y: 0, w: 0.8, h: 0.6 }, { x: 0, y: 0, w: 0.5, h: 0.5 }, 'se', 1, MIN), { x: 0, y: 0, w: 0.8, h: 0.8 });
    near(lockAspect({ x: 0, y: 0, w: 0.3, h: 0.5 }, { x: 0, y: 0, w: 0.5, h: 0.5 }, 'se', 1, MIN), { x: 0, y: 0, w: 0.3, h: 0.3 });
    near(lockAspect({ x: 0.2, y: 0.3, w: 0.6, h: 0.5 }, { x: 0.4, y: 0.4, w: 0.4, h: 0.4 }, 'nw', 1, MIN), { x: 0.2, y: 0.2, w: 0.6, h: 0.6 });
  });

  it('keeps wide ratios when dragging a corner', () => {
    near(lockAspect({ x: 0, y: 0, w: 0.5, h: 0.2 }, { x: 0, y: 0, w: 0.4, h: 0.2 }, 'se', 2, MIN), { x: 0, y: 0, w: 0.5, h: 0.25 });
  });

  it('grows around the centre of the far side when dragging an edge', () => {
    near(lockAspect({ x: 0.2, y: 0.4, w: 0.4, h: 0.2 }, { x: 0.2, y: 0.4, w: 0.2, h: 0.2 }, 'e', 1, MIN), { x: 0.2, y: 0.3, w: 0.4, h: 0.4 });
    near(lockAspect({ x: 0.4, y: 0.2, w: 0.2, h: 0.4 }, { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, 'n', 1, MIN), { x: 0.3, y: 0.2, w: 0.4, h: 0.4 });
  });

  it('stops at the edge of the image without losing the ratio', () => {
    near(lockAspect({ x: 0.5, y: 0.5, w: 0.6, h: 0.3 }, { x: 0.5, y: 0.5, w: 0.2, h: 0.2 }, 'se', 1, MIN), { x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
    near(lockAspect({ x: 0, y: 0.1, w: 0.9, h: 0.2 }, { x: 0, y: 0.1, w: 0.2, h: 0.2 }, 'e', 1, MIN), { x: 0, y: 0, w: 0.4, h: 0.4 });
  });

  it('never shrinks below the minimum size', () => {
    near(lockAspect({ x: 0, y: 0, w: 0.001, h: 0.001 }, { x: 0, y: 0, w: 0.5, h: 0.5 }, 'se', 1, MIN), { x: 0, y: 0, w: MIN, h: MIN });
  });
});
