import type { CropRect, FilterState, HiddenArea, ResizeState } from '../types';
import { buildFilterString } from '../hooks/useFilters';
import { paintHidden } from './hideAreas';
import { straightenScale } from './straighten';

interface Size { w: number; h: number; }

export interface ImageEdits {
  /** Painted over the source before every other edit. */
  hidden: HiddenArea[];
  crop: CropRect;
  resize: ResizeState;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  /** Degrees clockwise, applied to the source before flips and quarter turns. */
  straighten: number;
  filters: FilterState;
}

interface RenderOptions {
  /** Scale the result down to fit this box. Used by the preview. */
  maxSize?: Size;
}

export interface Rendered {
  ctx: CanvasRenderingContext2D;
  /**
   * Filters still to apply with pixel code, because this browser's canvas
   * ignores `ctx.filter`. Blur is already scaled to the canvas. Null when done.
   */
  pendingFilters: FilterState | null;
}

/** Work out which part of the source to draw, and at what size. */
export function layoutImage(source: Size, { crop, resize, rotation }: Pick<ImageEdits, 'crop' | 'resize' | 'rotation'>) {
  const src = {
    x: Math.round(crop.x * source.w),
    y: Math.round(crop.y * source.h),
    w: Math.max(1, Math.round(crop.w * source.w)),
    h: Math.max(1, Math.round(crop.h * source.h)),
  };
  const out = { w: src.w, h: src.h };

  if (resize.enabled && resize.unit === '%') {
    out.w = Math.round(src.w * resize.width / 100);
    out.h = Math.round(src.h * resize.height / 100);
  } else if (resize.enabled) {
    const tw = resize.width || src.w;
    const th = resize.height || src.h;
    if (resize.mode === 'fit') {
      const scale = Math.min(tw / src.w, th / src.h);
      out.w = Math.round(src.w * scale);
      out.h = Math.round(src.h * scale);
    } else {
      out.w = tw;
      out.h = th;
      if (resize.mode === 'crop') {
        const scale = Math.max(tw / src.w, th / src.h);
        const w = tw / scale;
        const h = th / scale;
        src.x += (src.w - w) / 2;
        src.y += (src.h - h) / 2;
        src.w = w;
        src.h = h;
      }
    }
  }

  out.w = Math.max(1, out.w);
  out.h = Math.max(1, out.h);
  const canvas = rotation % 180 === 0 ? { w: out.w, h: out.h } : { w: out.h, h: out.w };
  return { src, out, canvas };
}

let canvasFiltersCache: boolean | undefined;

/**
 * Whether this browser's canvas applies `ctx.filter`. Some Safari versions
 * expose the property but ignore it, so check by drawing rather than by name.
 */
export function canvasFiltersWork(): boolean {
  if (canvasFiltersCache !== undefined) return canvasFiltersCache;
  const source = document.createElement('canvas');
  source.width = source.height = 1;
  const target = document.createElement('canvas');
  target.width = target.height = 1;
  const sctx = source.getContext('2d');
  const tctx = target.getContext('2d', { willReadFrequently: true });
  if (!sctx || !tctx) return false;
  sctx.fillStyle = '#fff';
  sctx.fillRect(0, 0, 1, 1);
  tctx.filter = 'brightness(0)';
  tctx.drawImage(source, 0, 0);
  canvasFiltersCache = tctx.getImageData(0, 0, 1, 1).data[0] < 128;
  return canvasFiltersCache;
}

/** Paint a background behind what is already drawn, for formats without transparency. */
export function fillBackground(ctx: CanvasRenderingContext2D, color: string | undefined) {
  if (!color) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/**
 * The source with its hidden areas painted over, then turned by `straighten`
 * degrees and enlarged to fill its frame. Drawn at `resolution` of its full
 * size: the preview needs no more than it shows. With neither, the source
 * itself. Null when the browser can't provide a canvas.
 */
function prepareSource(img: HTMLImageElement, { hidden, straighten }: ImageEdits, resolution: number) {
  if (straighten === 0 && hidden.length === 0) return { source: img as CanvasImageSource, scale: 1 };
  const frame = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * resolution));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * resolution));
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.imageSmoothingQuality = 'high';
    return ctx;
  };

  let source: CanvasImageSource = img;
  if (hidden.length > 0) {
    // Before anything else, so that no later edit can bring back what is hidden.
    const ctx = frame();
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
    paintHidden(ctx, hidden);
    source = ctx.canvas;
  }
  if (straighten !== 0) {
    const ctx = frame();
    if (!ctx) return null;
    const { width, height } = ctx.canvas;
    const zoom = straightenScale(straighten, img.naturalWidth, img.naturalHeight);
    ctx.translate(width / 2, height / 2);
    ctx.rotate((straighten * Math.PI) / 180);
    ctx.scale(zoom, zoom);
    ctx.drawImage(source, -width / 2, -height / 2, width, height);
    source = ctx.canvas;
  }
  return { source, scale: (source as HTMLCanvasElement).width / img.naturalWidth };
}

/**
 * Draw the edited image. The preview and the export both go through here, so
 * they can't drift apart. Noise reduction, pixel filters for browsers that
 * need them, and the background are separate steps the caller finishes.
 * Returns null when the browser can't provide a 2D context.
 */
export function renderImage(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  edits: ImageEdits,
  { maxSize }: RenderOptions = {},
): Rendered | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const { src, out, canvas: full } = layoutImage({ w: img.naturalWidth, h: img.naturalHeight }, edits);
  const scale = maxSize ? Math.min(1, maxSize.w / full.w, maxSize.h / full.h) : 1;
  const w = out.w * scale;
  const h = out.h * scale;
  canvas.width = Math.max(1, Math.round(full.w * scale));
  canvas.height = Math.max(1, Math.round(full.h * scale));

  // Blur is measured in output pixels, so it shrinks along with a scaled-down preview.
  const filters = { ...edits.filters, blur: edits.filters.blur * scale };
  const useCanvasFilter = canvasFiltersWork();

  const prepared = prepareSource(img, edits, Math.min(1, Math.max(w / src.w, h / src.h)));
  if (!prepared) return null;
  const { source, scale: k } = prepared;

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((edits.rotation * Math.PI) / 180);
  ctx.scale(edits.flipH ? -1 : 1, edits.flipV ? -1 : 1);
  if (useCanvasFilter) ctx.filter = buildFilterString(filters);
  ctx.drawImage(source, src.x * k, src.y * k, src.w * k, src.h * k, -w / 2, -h / 2, w, h);
  ctx.restore();
  return { ctx, pendingFilters: useCanvasFilter ? null : filters };
}
