import { describe, it, expect, vi } from 'vitest';
import { resizeFor, runBatch, sortFiles, uniqueNames } from '../lib/batch';

describe('uniqueNames', () => {
  it('keeps each name with the new extension, and numbers repeats', () => {
    expect(uniqueNames(['beach.png', 'photo.jpg', 'photo.png'], 'jpg')).toEqual(['beach.jpg', 'photo.jpg', 'photo-2.jpg']);
  });

  it('treats names that differ only in case as repeats, as Mac and Windows do', () => {
    expect(uniqueNames(['Photo.jpg', 'photo.jpg'], 'webp')).toEqual(['Photo.webp', 'photo-2.webp']);
  });

  it('never reuses a number another file already has', () => {
    const names = uniqueNames(['a.jpg', 'a.png', 'a-2.jpg'], 'jpg');
    expect(new Set(names).size).toBe(3);
  });

  it('keeps dots inside a name, and names a file that has none', () => {
    expect(uniqueNames(['trip.day.1.jpg', '.png'], 'jpg')).toEqual(['trip.day.1.jpg', 'image.jpg']);
  });
});

describe('sortFiles', () => {
  it('sets aside files that are the wrong type or too big', () => {
    const good = new File(['x'], 'a.png', { type: 'image/png' });
    const pdf = new File(['x'], 'b.pdf', { type: 'application/pdf' });
    const big = new File(['x'], 'c.png', { type: 'image/png' });
    Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });
    expect(sortFiles([good, pdf, big])).toEqual({ usable: [good], skipped: [pdf, big] });
  });
});

describe('resizeFor', () => {
  const size = { w: 4000, h: 3000 };

  it('scales by a percentage', () => {
    expect(resizeFor(size, { enabled: true, by: 'percent', percent: 70, side: 1 })).toMatchObject({ enabled: true, unit: '%', width: 70, height: 70 });
  });

  it('fits the longest side, whichever way the photo is turned', () => {
    const resize = { enabled: true, by: 'side' as const, percent: 70, side: 2000 };
    expect(resizeFor(size, resize)).toMatchObject({ enabled: true, unit: 'px', mode: 'fit', width: 2000, height: 2000 });
    expect(resizeFor({ w: 3000, h: 4000 }, resize)).toMatchObject({ enabled: true, width: 2000, height: 2000 });
  });

  it('leaves a photo that is already small enough, and everything when off', () => {
    expect(resizeFor({ w: 800, h: 600 }, { enabled: true, by: 'side', percent: 70, side: 2000 }).enabled).toBe(false);
    expect(resizeFor(size, { enabled: false, by: 'percent', percent: 70, side: 1 }).enabled).toBe(false);
  });
});

describe('runBatch', () => {
  const items = ['a', 'b', 'c'].map((id) => ({ id, file: new File([id], `${id}.png`, { type: 'image/png' }) }));
  const signal = () => new AbortController().signal;

  it('converts one file at a time, in order, and carries on after a failure', async () => {
    let active = 0;
    const convert = vi.fn(async (file: File) => {
      active += 1;
      expect(active).toBe(1);
      await Promise.resolve();
      active -= 1;
      if (file.name === 'b.png') throw new Error('Damaged.');
      return new Blob([file.name]);
    });
    const changes: string[] = [];
    const results = await runBatch(items, convert, signal(), (id, change) => changes.push(`${id} ${change.status}`));
    expect(results.map((r) => r.id)).toEqual(['a', 'c']);
    expect(changes).toEqual(['a working', 'a done', 'b working', 'b failed', 'c working', 'c done']);
  });

  it('says why a file failed, in words', async () => {
    const seen: (string | undefined)[] = [];
    await runBatch(items.slice(0, 2), async (file) => { throw file.name === 'a.png' ? new Error('Damaged.') : 'odd'; }, signal(), (_, c) => {
      if (c.status === 'failed') seen.push(c.error);
    });
    expect(seen).toEqual(['Damaged.', 'This image couldn’t be converted.']);
  });

  it('stops at once when cancelled, even in the middle of a slow file', async () => {
    const abort = new AbortController();
    const convert = vi.fn(() => new Promise<Blob>(() => {})); // never finishes
    const run = runBatch(items, convert, abort.signal, () => {});
    await Promise.resolve();
    abort.abort();
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    expect(convert).toHaveBeenCalledTimes(1);
  });
});
