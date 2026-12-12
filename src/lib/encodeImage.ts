import { encodeAvif } from './avifEncoder';
import { canEncode } from './encodeSupport';

/**
 * Save what `canvas` shows as `mime`. The browser saves what it can; AVIF
 * falls back to the bundled encoder where the browser can't save it.
 */
export function encodeImage(canvas: HTMLCanvasElement, mime: string, quality?: number, signal?: AbortSignal): Promise<Blob> {
  if (mime === 'image/avif' && !canEncode(mime)) return encodeAvif(canvas, quality, signal);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The browser couldn’t save this format. Try PNG.'))),
      mime,
      quality,
    );
  });
}
