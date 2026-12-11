import type { CropHandle, CropRect } from '../types';

/** Crop shapes, as width over height of the image as shown. Original is filled in from the image. */
export const CROP_ASPECTS = [
  { value: 'free', label: 'Freeform', ratio: null },
  { value: 'original', label: 'Original', ratio: null },
  { value: 'square', label: 'Square (1:1)', ratio: 1 },
  { value: '4:5', label: 'Portrait (4:5)', ratio: 4 / 5 },
  { value: '2:3', label: 'Portrait (2:3)', ratio: 2 / 3 },
  { value: '9:16', label: 'Story (9:16)', ratio: 9 / 16 },
  { value: '3:2', label: 'Landscape (3:2)', ratio: 3 / 2 },
  { value: '16:9', label: 'Widescreen (16:9)', ratio: 16 / 9 },
] as const;
export type CropAspect = (typeof CROP_ASPECTS)[number]['value'];

/*
 * Selections here are in the 0–1 space of the image as shown, so a ratio `k`
 * is width over height in those units: a pixel ratio times shown height over width.
 */

/** The largest area of ratio `k` inside the selection, centred on it. */
export function fitAspect(rect: CropRect, k: number): CropRect {
  const w = rect.w / rect.h > k ? rect.h * k : rect.w;
  const h = w / k;
  return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h };
}

/** The point that stays put while a handle is dragged, as a fraction across and down the selection. */
const ANCHOR: Record<Exclude<CropHandle, 'move'>, [number, number]> = {
  nw: [1, 1], n: [0.5, 1], ne: [0, 1],
  w: [1, 0.5], e: [0, 0.5],
  sw: [1, 0], s: [0.5, 0], se: [0, 0],
};

/**
 * Turns a freely dragged selection into one of ratio `k`. Edges set the size
 * along their own axis; corners follow whichever axis moved further. The
 * selection grows from the anchor and stops at the edge of the image.
 */
export function lockAspect(free: CropRect, start: CropRect, handle: CropHandle, k: number, minSize: number): CropRect {
  if (handle === 'move') return free;
  const [fx, fy] = ANCHOR[handle];
  const px = start.x + fx * start.w;
  const py = start.y + fy * start.h;

  let w: number;
  if (handle === 'e' || handle === 'w') w = free.w;
  else if (handle === 'n' || handle === 's') w = free.h * k;
  else w = Math.abs(free.w - start.w) >= Math.abs(free.h - start.h) * k ? free.w : free.h * k;

  const limits = [
    fx > 0 ? px / fx : Infinity,
    fx < 1 ? (1 - px) / (1 - fx) : Infinity,
    fy > 0 ? (k * py) / fy : Infinity,
    fy < 1 ? (k * (1 - py)) / (1 - fy) : Infinity,
  ];
  w = Math.min(Math.max(w, minSize, minSize * k), ...limits);
  const h = w / k;
  return { x: px - fx * w, y: py - fy * h, w, h };
}
