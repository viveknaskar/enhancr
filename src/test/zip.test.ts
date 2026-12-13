import { describe, it, expect } from 'vitest';
import { crc32, zipBlobs } from '../lib/zip';

const text = (s: string) => new TextEncoder().encode(s);
const zipped = async (entries: { name: string; blob: Blob }[]) => new Uint8Array(await (await zipBlobs(entries)).arrayBuffer());

/** Reads a ZIP the way an unzip tool does: from the end record to the central directory to each file. */
function readZip(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const files: { name: string; data: string; crc: number; method: number }[] = [];
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength));
    expect(view.getUint32(local, true)).toBe(0x04034b50);
    expect(view.getUint32(local + 14, true)).toBe(crc);
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    files.push({ name, crc, method, data: new TextDecoder().decode(zip.subarray(dataStart, dataStart + size)) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}

describe('crc32', () => {
  it('matches the standard checksum', () => {
    expect(crc32(text(''))).toBe(0);
    expect(crc32(text('hello'))).toBe(0x3610a686);
    expect(crc32(text('The quick brown fox jumps over the lazy dog'))).toBe(0x414fa339);
  });
});

describe('zipBlobs', () => {
  it('stores each file with its name, contents, and checksum', async () => {
    const files = readZip(await zipped([
      { name: 'photo-r1-c1.png', blob: new Blob(['first piece']) },
      { name: 'photo-r1-c2.png', blob: new Blob(['second']) },
    ]));
    expect(files).toEqual([
      { name: 'photo-r1-c1.png', data: 'first piece', crc: crc32(text('first piece')), method: 0 },
      { name: 'photo-r1-c2.png', data: 'second', crc: crc32(text('second')), method: 0 },
    ]);
  });

  it('keeps names outside ASCII intact', async () => {
    expect(readZip(await zipped([{ name: 'café-1.jpg', blob: new Blob(['x']) }]))[0].name).toBe('café-1.jpg');
  });

  it('refuses a ZIP too big for the format, rather than saving a broken one', async () => {
    const huge = new Blob(['x']);
    Object.defineProperty(huge, 'size', { value: 2 ** 32 });
    await expect(zipBlobs([{ name: 'a.png', blob: huge }])).rejects.toThrow(/too big.*fewer images/i);
  });
});
