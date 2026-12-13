import { HIDE_MIN_SIZE } from '../constants';
import type { CropRect } from '../types';

export interface Point { x: number; y: number; }
export type AreaHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** The area between two points, in either order, kept inside the photo. Everything is a fraction of its size. */
export function drawArea(from: Point, to: Point): CropRect {
  const [x0, x1] = [clamp(from.x, 0, 1), clamp(to.x, 0, 1)];
  const [y0, y1] = [clamp(from.y, 0, 1), clamp(to.y, 0, 1)];
  const w = Math.max(HIDE_MIN_SIZE, Math.abs(x1 - x0));
  const h = Math.max(HIDE_MIN_SIZE, Math.abs(y1 - y0));
  return { x: Math.min(x0, x1, 1 - w), y: Math.min(y0, y1, 1 - h), w, h };
}

/** Move an area, or resize it by a corner while the opposite corner stays still. */
export function dragArea(handle: AreaHandle, { x, y, w, h }: CropRect, dx: number, dy: number): CropRect {
  if (handle === 'move') return { x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h };
  let [left, top, right, bottom] = [x, y, x + w, y + h];
  if (handle === 'nw' || handle === 'sw') left = clamp(left + dx, 0, right - HIDE_MIN_SIZE);
  else right = clamp(right + dx, left + HIDE_MIN_SIZE, 1);
  if (handle === 'nw' || handle === 'ne') top = clamp(top + dy, 0, bottom - HIDE_MIN_SIZE);
  else bottom = clamp(bottom + dy, top + HIDE_MIN_SIZE, 1);
  return { x: left, y: top, w: right - left, h: bottom - top };
}
