import { withImage } from './loadImage';

/** Large enough to stay sharp at twice the size a row shows it. */
const SIZE = 88;

let queue: Promise<unknown> = Promise.resolve();

/** A small square picture of the file, or null if it can't be opened. Made one at a time to save memory. */
export function makeThumbnail(file: File, signal: AbortSignal): Promise<string | null> {
  const job = queue.then(async () => {
    if (signal.aborted) return null;
    return withImage(file, (img) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      const scale = Math.max(SIZE / img.naturalWidth, SIZE / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
      return canvas.toDataURL();
    });
  }).catch(() => null); // The row says why when the file is converted
  queue = job;
  return job;
}
