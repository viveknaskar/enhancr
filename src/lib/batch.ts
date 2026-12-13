import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES } from '../constants';
import type { ResizeState } from '../types';
import { isHeic } from './heic';

export interface BatchItem {
  id: string;
  file: File;
}

export type BatchChange =
  | { status: 'waiting' | 'working' }
  | { status: 'done'; size: number }
  | { status: 'failed'; error: string };

export interface BatchResize {
  enabled: boolean;
  by: 'percent' | 'side';
  percent: number;
  /** Longest side in pixels. */
  side: number;
}

/** Output names: each file's own name with a new extension, numbered where two would clash. */
export function uniqueNames(names: string[], extension: string): string[] {
  // Mac and Windows treat Photo.jpg and photo.jpg as the same file.
  const used = new Set<string>();
  return names.map((name) => {
    const base = name.replace(/\.[^.]*$/, '') || 'image';
    let unique = base;
    for (let n = 2; used.has(unique.toLowerCase()); n += 1) unique = `${base}-${n}`;
    used.add(unique.toLowerCase());
    return `${unique}.${extension}`;
  });
}

/** Separate the files Enhancr can try from those of the wrong type or over the size limit. */
export function sortFiles(files: File[]): { usable: File[]; skipped: File[] } {
  const isUsable = (file: File) => (ACCEPTED_TYPES.includes(file.type) || isHeic(file)) && file.size <= MAX_UPLOAD_BYTES;
  return { usable: files.filter(isUsable), skipped: files.filter((file) => !isUsable(file)) };
}

/** One batch setting applied to an image of any shape. Never enlarges. */
export function resizeFor(size: { w: number; h: number }, { enabled, by, percent, side }: BatchResize): ResizeState {
  const value = by === 'percent' ? percent : side;
  return {
    enabled: enabled && (by === 'percent' ? percent < 100 : Math.max(size.w, size.h) > side),
    width: value,
    height: value,
    unit: by === 'percent' ? '%' : 'px',
    mode: 'fit',
    lockAspect: true,
  };
}

/**
 * Convert the files one at a time, since each is large once open. A file that
 * fails is reported and skipped. Rejects as soon as `signal` is aborted.
 */
export async function runBatch(
  items: BatchItem[],
  convert: (file: File, signal: AbortSignal) => Promise<Blob>,
  signal: AbortSignal,
  onChange: (id: string, change: BatchChange) => void,
): Promise<{ id: string; blob: Blob }[]> {
  // An encoder can't be stopped halfway, so cancelling stops waiting for it instead.
  const cancelled = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), { once: true });
  });
  cancelled.catch(() => { /* Handled by the race below, if one is running. */ });

  const results: { id: string; blob: Blob }[] = [];
  for (const { id, file } of items) {
    onChange(id, { status: 'working' });
    try {
      const blob = await Promise.race([convert(file, signal), cancelled]);
      results.push({ id, blob });
      onChange(id, { status: 'done', size: blob.size });
    } catch (error) {
      if (signal.aborted) throw error;
      onChange(id, { status: 'failed', error: error instanceof Error ? error.message : 'This image couldn’t be converted.' });
    }
  }
  return results;
}
