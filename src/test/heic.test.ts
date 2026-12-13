import { describe, it, expect, vi } from 'vitest';
import { createHeicDecoder, createHeicReader, isHeic } from '../lib/heic';
import { displayP3ToSrgb, usesDisplayP3 } from '../lib/displayP3';
import type { WorkerLike } from '../lib/workerQueue';

const file = (name: string, type = '') => new File(['x'], name, { type });

describe('isHeic', () => {
  it('goes by type, or by name where the browser gives no type', () => {
    for (const f of [file('a', 'image/heic'), file('a', 'image/heif'), file('a', 'image/heic-sequence'), file('IMG_1.HEIC'), file('b.heif')]) {
      expect(isHeic(f)).toBe(true);
    }
    expect(isHeic(file('a.png', 'image/png'))).toBe(false);
    expect(isHeic(file('renamed.heic', 'image/jpeg'))).toBe(false);
    expect(isHeic(file('heic'))).toBe(false);
  });
});

describe('createHeicReader', () => {
  const decoded = new Blob(['png'], { type: 'image/png' });

  it('leaves other images alone', async () => {
    const opens = vi.fn();
    const png = file('a.png', 'image/png');
    expect(await createHeicReader(opens, vi.fn())(png)).toBe(png);
    expect(opens).not.toHaveBeenCalled();
  });

  it('uses the browser where it can, without loading the decoder', async () => {
    const decode = vi.fn();
    const result = await createHeicReader(async () => true, decode)(file('a.HEIC'));
    expect(result.type).toBe('image/heic');
    expect(decode).not.toHaveBeenCalled();
  });

  it('decodes where the browser cannot, and asks the browser only once', async () => {
    const opens = vi.fn(async () => false);
    const read = createHeicReader(opens, async () => decoded);
    expect(await read(file('a.heic'))).toBe(decoded);
    expect(await read(file('b.heic'))).toBe(decoded);
    expect(opens).toHaveBeenCalledTimes(1);
  });

  it('asks again after a damaged file, which says nothing about the browser', async () => {
    const opens = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const decode = vi.fn().mockRejectedValueOnce(new Error('Damaged.'));
    const read = createHeicReader(opens, decode);
    await expect(read(file('bad.heic'))).rejects.toThrow('Damaged.');
    expect((await read(file('good.heic'))).type).toBe('image/heic');
  });
});

describe('createHeicDecoder', () => {
  const setup = () => {
    const ids: number[] = [];
    const worker: WorkerLike = { onmessage: null, postMessage: (m) => { ids.push((m as { id: number }).id); }, terminate: vi.fn() };
    const reply = (data: object) => worker.onmessage?.({ data: { id: ids[ids.length - 1], ...data } } as MessageEvent);
    return { worker, reply, decode: createHeicDecoder(() => worker) };
  };
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it('returns the picture, then closes the worker to free its memory', async () => {
    const { worker, reply, decode } = setup();
    const result = decode(file('a.heic'));
    await flush();
    const blob = new Blob(['png']);
    reply({ blob });
    expect(await result).toBe(blob);
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('tells a damaged photo from a decoder that did not load', async () => {
    const { worker, reply, decode } = setup();
    const damaged = decode(file('a.heic'));
    await flush();
    reply({ error: 'unreadable' });
    await expect(damaged).rejects.toThrow(/couldn’t be opened/);
    const offline = decode(file('a.heic'));
    await flush();
    worker.onerror?.({ message: 'x' } as ErrorEvent);
    await expect(offline).rejects.toThrow(/connection/);
    const missing = decode(file('a.heic'));
    await flush();
    reply({ error: 'load' });
    await expect(missing).rejects.toThrow(/connection/);
  });
});

describe('Display P3 photos', () => {
  const box = (type: string, body: number[]) => [0, 0, 0, 8 + type.length + body.length, ...[...'colr', ...type].map((c) => c.charCodeAt(0)), ...body];
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const utf16 = (s: string) => [...s].flatMap((c) => [0, c.charCodeAt(0)]);

  it('are recognised from the colour details in the file', () => {
    expect(usesDisplayP3(new Uint8Array([1, 2, ...box('prof', [0, 0, ...utf16('Display P3'), 0])]))).toBe(true);
    expect(usesDisplayP3(new Uint8Array(box('prof', ascii('Display P3'))))).toBe(true);
    expect(usesDisplayP3(new Uint8Array(box('nclx', [0, 12, 0, 13, 0, 6, 128])))).toBe(true);
  });

  it('are told from sRGB ones, even if the words appear elsewhere', () => {
    expect(usesDisplayP3(new Uint8Array(box('prof', ascii('sRGB IEC61966'))))).toBe(false);
    expect(usesDisplayP3(new Uint8Array([...box('nclx', [0, 1, 0, 13, 0, 6, 128]), ...ascii('Display P3')]))).toBe(false);
    expect(usesDisplayP3(new Uint8Array(ascii('colr')))).toBe(false);
  });

  it('keep their colours, greys, and transparency', () => {
    const px = new Uint8ClampedArray([98, 197, 81, 255, 128, 128, 128, 40, 255, 255, 255, 255, 0, 0, 0, 255]);
    displayP3ToSrgb(px);
    [40, 200, 60].forEach((v, i) => expect(Math.abs(px[i] - v)).toBeLessThanOrEqual(4)); // What macOS started from
    expect([...px.slice(4)]).toEqual([128, 128, 128, 40, 255, 255, 255, 255, 0, 0, 0, 255]);
  });
});
