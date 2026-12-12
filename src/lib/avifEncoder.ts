/**
 * Saves AVIF with a WebAssembly encoder, for browsers whose canvas can't.
 * The encoder is large and slow, so it loads in a worker the first time it
 * is needed and handles one image at a time.
 */

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror?: ((event: ErrorEvent) => void) | null;
}

interface Reply {
  id: number;
  buffer?: ArrayBuffer;
  error?: string;
}

const failure = (detail: string) => new Error(`The AVIF couldn’t be saved (${detail}). Try another format.`);

/** An encoder that runs `makeWorker`'s worker, one image at a time. */
export function createAvifEncoder(makeWorker: () => WorkerLike) {
  let worker: WorkerLike | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let nextId = 0;

  const run = (pixels: ImageData, quality: number) => new Promise<Blob>((resolve, reject) => {
    const current = worker ?? (worker = makeWorker());
    const id = ++nextId;
    current.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.id !== id) return;
      if (data.buffer) resolve(new Blob([data.buffer], { type: 'image/avif' }));
      else reject(failure(data.error ?? 'unknown error'));
    };
    // A worker that fails to load can't be reused; the next image starts a new one.
    current.onerror = (event) => {
      worker = null;
      reject(failure(event.message || 'the encoder didn’t load'));
    };
    const buffer = pixels.data.buffer as ArrayBuffer;
    current.postMessage({ id, width: pixels.width, height: pixels.height, pixels: buffer, quality: Math.round(quality * 100) }, [buffer]);
  });

  /** Encode `pixels`. A `signal` aborted before its turn skips it. */
  return (pixels: ImageData, quality = 0.9, signal?: AbortSignal): Promise<Blob> => {
    const job = queue.then(() => {
      if (signal?.aborted) throw new DOMException('No longer needed', 'AbortError');
      return run(pixels, quality);
    });
    queue = job.catch(() => undefined);
    return job;
  };
}

const encode = createAvifEncoder(() => new Worker(new URL('../avif.worker.ts', import.meta.url), { type: 'module' }));

/** Encode what `canvas` shows as AVIF. */
export function encodeAvif(canvas: HTMLCanvasElement, quality?: number, signal?: AbortSignal): Promise<Blob> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(failure('the browser couldn’t read the image'));
  return encode(ctx.getImageData(0, 0, canvas.width, canvas.height), quality, signal);
}
