/**
 * Saves AVIF with a WebAssembly encoder, for browsers whose canvas can't.
 * The encoder is large and slow, so it loads in a worker the first time it
 * is needed and handles one image at a time.
 */

import { createWorkerQueue, WorkerLike } from './workerQueue';

interface Reply {
  id: number;
  buffer?: ArrayBuffer;
  error?: string;
}

const failure = (detail: string) => new Error(`The AVIF couldn’t be saved (${detail}). Try another format.`);

/** An encoder that runs `makeWorker`'s worker, one image at a time. */
export function createAvifEncoder(makeWorker: () => WorkerLike) {
  const send = createWorkerQueue<Reply>(makeWorker, (detail) => failure(detail || 'the encoder didn’t load'));

  /** Encode `pixels`. A `signal` aborted before its turn skips it. */
  return async (pixels: ImageData, quality = 0.9, signal?: AbortSignal): Promise<Blob> => {
    const buffer = pixels.data.buffer as ArrayBuffer;
    const message = { width: pixels.width, height: pixels.height, pixels: buffer, quality: Math.round(quality * 100) };
    const reply = await send(() => ({ message, transfer: [buffer] }), signal);
    if (!reply.buffer) throw failure(reply.error ?? 'unknown error');
    return new Blob([reply.buffer], { type: 'image/avif' });
  };
}

const encode = createAvifEncoder(() => new Worker(new URL('../avif.worker.ts', import.meta.url), { type: 'module' }));

/** Encode what `canvas` shows as AVIF. */
export function encodeAvif(canvas: HTMLCanvasElement, quality?: number, signal?: AbortSignal): Promise<Blob> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(failure('the browser couldn’t read the image'));
  return encode(ctx.getImageData(0, 0, canvas.width, canvas.height), quality, signal);
}
