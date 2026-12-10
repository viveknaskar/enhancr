import type { CropRect, FilterState, ResizeState } from '../types';
import { buildFilterString } from '../hooks/useFilters';

interface Size { w: number; h: number; }

export interface ImageEdits {
  crop: CropRect;
  resize: ResizeState;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  filters: FilterState;
}

interface RenderOptions {
  /** Fill behind the image, for formats without transparency. */
  background?: string;
  /** Scale the result down to fit this box. Used by the preview. */
  maxSize?: Size;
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

/** Safari may lack canvas filters; callers can fall back to CSS for on-screen use. */
export function supportsCanvasFilter(ctx: CanvasRenderingContext2D): boolean {
  return 'filter' in ctx;
}

/**
 * Draw the edited image. The preview and the export both go through here, so
 * they can't drift apart. Noise reduction is a separate, slower pass.
 * Returns null when the browser can't provide a 2D context.
 */
export function renderImage(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  edits: ImageEdits,
  { background, maxSize }: RenderOptions = {},
): CanvasRenderingContext2D | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { src, out, canvas: full } = layoutImage({ w: img.naturalWidth, h: img.naturalHeight }, edits);
  const scale = maxSize ? Math.min(1, maxSize.w / full.w, maxSize.h / full.h) : 1;
  const w = out.w * scale;
  const h = out.h * scale;
  canvas.width = Math.max(1, Math.round(full.w * scale));
  canvas.height = Math.max(1, Math.round(full.h * scale));

  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((edits.rotation * Math.PI) / 180);
  ctx.scale(edits.flipH ? -1 : 1, edits.flipV ? -1 : 1);
  // Blur is measured in output pixels, so it shrinks along with a scaled-down preview.
  ctx.filter = buildFilterString({ ...edits.filters, blur: edits.filters.blur * scale });
  ctx.drawImage(img, src.x, src.y, src.w, src.h, -w / 2, -h / 2, w, h);
  ctx.restore();
  return ctx;
}
