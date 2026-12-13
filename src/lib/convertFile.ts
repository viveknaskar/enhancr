import { DEFAULT_CROP, FILTER_DEFAULTS } from '../types';
import { BatchResize, resizeFor } from './batch';
import { encodeImage } from './encodeImage';
import { fitReduced } from './fitToSize';
import { withImage } from './loadImage';
import { fillBackground, renderImage } from './renderImage';

export interface ConvertSettings {
  mime: string;
  quality?: number;
  /** Painted behind formats without transparency. */
  background?: string;
  resize: BatchResize;
  /** A file size to stay under, and how to name it to people. */
  limit: { bytes: number; label: string } | null;
}

/** Resize and save one file as it is, with no edits. */
export function convertFile(file: File, { mime, quality, background, resize, limit }: ConvertSettings, signal: AbortSignal): Promise<Blob> {
  return withImage(file, async (img) => {
    const canvas = document.createElement('canvas');
    const rendered = renderImage(canvas, img, {
      hidden: [],
      crop: DEFAULT_CROP,
      resize: resizeFor({ w: img.naturalWidth, h: img.naturalHeight }, resize),
      rotation: 0,
      flipH: false,
      flipV: false,
      straighten: 0,
      filters: FILTER_DEFAULTS,
    });
    // With no edits, there are never filters left to apply.
    if (!rendered) throw new Error('The browser couldn’t prepare this image. Try a smaller one.');
    fillBackground(rendered.ctx, background);

    try {
      if (!limit) return await encodeImage(canvas, mime, quality, signal);
      const original = file.type === mime ? file.size : null;
      const { blob, fits } = await fitReduced((percent) => encodeImage(canvas, mime, percent / 100, signal), limit.bytes, original, signal);
      if (!fits) throw new Error(`Can’t get under ${limit.label}. Choose a smaller size under Resize.`);
      return blob;
    } finally {
      canvas.width = canvas.height = 0; // Frees the pixels now; Safari can hold on to them
    }
  });
}
