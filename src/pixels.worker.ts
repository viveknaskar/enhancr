/// <reference lib="webworker" />
import { applyFilters, medianDenoise } from './lib/pixelFilters';
import type { PixelJob } from './lib/pixelWorker';

self.onmessage = (e: MessageEvent<PixelJob & { data: Uint8ClampedArray; width: number; height: number }>) => {
  const { data, width, height, filters, denoise } = e.data;
  if (filters) applyFilters(data, width, height, filters);
  if (denoise) medianDenoise(data, width, height, denoise);
  self.postMessage({ data }, [data.buffer]);
};
