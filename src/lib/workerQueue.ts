export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror?: ((event: ErrorEvent) => void) | null;
  terminate?(): void;
}

interface Options {
  /** Close the worker whenever nothing is waiting, to free its memory. */
  closeWhenIdle?: boolean;
}

/**
 * Send jobs to `makeWorker`'s worker one at a time, starting it when first
 * needed. Every reply must carry the `id` sent with its job. `onCrash` turns a
 * worker that fails to load or stops into an error to show.
 */
export function createWorkerQueue<Reply extends { id: number }>(
  makeWorker: () => WorkerLike,
  onCrash: (detail: string) => Error,
  { closeWhenIdle = false }: Options = {},
) {
  let worker: WorkerLike | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let nextId = 0;
  let pending = 0;

  const run = (message: object, transfer: Transferable[]) => new Promise<Reply>((resolve, reject) => {
    const current = worker ?? (worker = makeWorker());
    const id = ++nextId;
    current.onmessage = ({ data }: MessageEvent<Reply>) => { if (data.id === id) resolve(data); };
    // A worker that fails to load can't be reused; the next job starts a new one.
    current.onerror = (event) => {
      worker = null;
      reject(onCrash(event.message));
    };
    current.postMessage({ id, ...message }, transfer);
  });

  /** `prepare` is called when the job's turn comes. A `signal` aborted before then skips it. */
  return (prepare: () => { message: object; transfer?: Transferable[] }, signal?: AbortSignal): Promise<Reply> => {
    pending += 1;
    const job = queue.then(() => {
      if (signal?.aborted) throw new DOMException('No longer needed', 'AbortError');
      const { message, transfer = [] } = prepare();
      return run(message, transfer);
    }).finally(() => {
      pending -= 1;
      if (closeWhenIdle && pending === 0) {
        worker?.terminate?.();
        worker = null;
      }
    });
    queue = job.catch(() => undefined);
    return job;
  };
}
