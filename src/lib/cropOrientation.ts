import type { CropRect } from '../types';

export interface Orientation {
  rotation: number;
  flipH: boolean;
  flipV: boolean;
}

function flip({ x, y, w, h }: CropRect, { flipH, flipV }: Orientation): CropRect {
  return { x: flipH ? 1 - x - w : x, y: flipV ? 1 - y - h : y, w, h };
}

function rotate({ x, y, w, h }: CropRect, degrees: number): CropRect {
  switch (degrees) {
    case 90:  return { x: 1 - y - h, y: x,         w: h, h: w };
    case 180: return { x: 1 - x - w, y: 1 - y - h, w,    h };
    case 270: return { x: y,         y: 1 - x - w, w: h, h: w };
    default:  return { x, y, w, h };
  }
}

/** Where a region of the source image appears once the image is flipped, then rotated. */
export function cropToView(crop: CropRect, orientation: Orientation): CropRect {
  return rotate(flip(crop, orientation), orientation.rotation);
}

/** The source region behind a selection made on the flipped and rotated image. */
export function cropFromView(view: CropRect, orientation: Orientation): CropRect {
  return flip(rotate(view, (360 - orientation.rotation) % 360), orientation);
}
