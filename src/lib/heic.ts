import { unreadableMessage } from './unreadable';
import { createWorkerQueue, WorkerLike } from './workerQueue';

/** Whether a file is HEIC, the format iPhones save. Many browsers give it no type, so its name counts too. */
export function isHeic(file: File): boolean {
  return file.type ? /^image\/hei[cf]/.test(file.type) : /\.hei[cf]$/i.test(file.name);
}

interface Reply {
  id: number;
  blob?: Blob;
  error?: 'load' | 'unreadable';
}

const notLoaded = () => new Error('The HEIC reader didn’t load. Check your connection and try again.');

/** A decoder that runs `makeWorker`'s worker, one photo at a time, and gives back a PNG. */
export function createHeicDecoder(makeWorker: () => WorkerLike) {
  const send = createWorkerQueue<Reply>(makeWorker, notLoaded, { closeWhenIdle: true });
  return async (file: Blob): Promise<Blob> => {
    const { blob, error } = await send(() => ({ message: { file } }));
    if (blob) return blob;
    throw error === 'load' ? notLoaded() : new Error(unreadableMessage('image/heic'));
  };
}

/** Turns a file into one this browser can show: itself where possible, else a decoded copy. */
export function createHeicReader(opens: (file: Blob) => Promise<boolean>, decode: (file: Blob) => Promise<Blob>) {
  let needsDecoder = false;
  return async (file: File): Promise<Blob> => {
    if (!isHeic(file)) return file;
    if (!needsDecoder) {
      const typed = file.type ? file : new Blob([file], { type: 'image/heic' });
      if (await opens(typed)) return typed;
    }
    const decoded = await decode(file);
    needsDecoder = true; // It was a good photo, so the browser is what couldn't open it
    return decoded;
  };
}

function opensHere(file: Blob): Promise<boolean> {
  const url = URL.createObjectURL(file);
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

export const readableImage = createHeicReader(
  opensHere,
  createHeicDecoder(() => new Worker(new URL('../heic.worker.ts', import.meta.url), { type: 'module' })),
);
