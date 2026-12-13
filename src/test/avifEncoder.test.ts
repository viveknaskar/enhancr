import { describe, it, expect, vi } from 'vitest';
import { createAvifEncoder } from '../lib/avifEncoder';
import type { WorkerLike } from '../lib/workerQueue';

/** A stand-in worker that answers when told to. */
function fakeWorker() {
  const posted: { id: number; width: number; height: number; quality: number }[] = [];
  const worker: WorkerLike & { reply: (bytes: number[]) => void; fail: (message: string) => void } = {
    onmessage: null,
    postMessage: vi.fn((message: { id: number; width: number; height: number; quality: number }) => { posted.push(message); }),
    reply(bytes) { const { id } = posted[posted.length - 1]; worker.onmessage?.({ data: { id, buffer: new Uint8Array(bytes).buffer } } as MessageEvent); },
    fail(message) { const { id } = posted[posted.length - 1]; worker.onmessage?.({ data: { id, error: message } } as MessageEvent); },
  };
  return { worker, posted };
}

const pixels = (w = 2, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) as ImageData;
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('createAvifEncoder', () => {
  it('sends the pixels and quality from 0 to 100, and returns an AVIF file', async () => {
    const { worker, posted } = fakeWorker();
    const encode = createAvifEncoder(() => worker);
    const result = encode(pixels(3, 2), 0.72);
    await flush();
    expect(posted[0]).toMatchObject({ width: 3, height: 2, quality: 72 });
    worker.reply([1, 2, 3]);
    const blob = await result;
    expect(blob.type).toBe('image/avif');
    expect(blob.size).toBe(3);
  });

  it('encodes one image at a time, in order', async () => {
    const { worker, posted } = fakeWorker();
    const encode = createAvifEncoder(() => worker);
    const first = encode(pixels(), 0.5);
    const second = encode(pixels(), 0.6);
    await flush();
    expect(posted).toHaveLength(1);
    worker.reply([1]);
    await first;
    await flush();
    expect(posted).toHaveLength(2);
    expect(posted[1].quality).toBe(60);
    worker.reply([1, 1]);
    expect((await second).size).toBe(2);
  });

  it('skips an image whose result is no longer wanted before it starts', async () => {
    const { worker, posted } = fakeWorker();
    const encode = createAvifEncoder(() => worker);
    const first = encode(pixels(), 0.5);
    const stale = new AbortController();
    const skipped = encode(pixels(), 0.6, stale.signal);
    const last = encode(pixels(), 0.7);
    stale.abort();
    await flush();
    worker.reply([1]);
    await first;
    await expect(skipped).rejects.toMatchObject({ name: 'AbortError' });
    await flush();
    expect(posted.map((p) => p.quality)).toEqual([50, 70]);
    worker.reply([1]);
    await last;
  });

  it('reports a failed encode and carries on with the next', async () => {
    const { worker } = fakeWorker();
    const encode = createAvifEncoder(() => worker);
    const failed = encode(pixels(), 0.5);
    const next = encode(pixels(), 0.5);
    await flush();
    worker.fail('out of memory');
    await expect(failed).rejects.toThrow(/AVIF/);
    await flush();
    worker.reply([9]);
    expect((await next).size).toBe(1);
  });

  it('starts the worker only when first needed', () => {
    const make = vi.fn(() => fakeWorker().worker);
    createAvifEncoder(make);
    expect(make).not.toHaveBeenCalled();
  });
});
