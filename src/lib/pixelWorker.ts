import type { FilterState } from '../types';

export interface PixelJob {
  /** Filters to apply in pixel code, for browsers without canvas filters. */
  filters?: FilterState | null;
  /** Noise reduction strength from 0 to 1. */
  denoise?: number;
}

/** Process pixels in a worker. Aborting stops the worker and leaves the promise pending. */
export function processPixels(imageData: ImageData, job: PixelJob, signal: AbortSignal): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../pixels.worker.ts', import.meta.url), { type: 'module' });
    signal.addEventListener('abort', () => worker.terminate(), { once: true });
    worker.onmessage = (e) => {
      worker.terminate();
      resolve(new ImageData(e.data.data, imageData.width, imageData.height));
    };
    worker.onerror = (e) => { worker.terminate(); reject(e); };
    const copy = new Uint8ClampedArray(imageData.data);
    worker.postMessage({ data: copy, width: imageData.width, height: imageData.height, ...job }, [copy.buffer]);
  });
}
