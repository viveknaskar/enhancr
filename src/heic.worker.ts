import libraryUrl from 'libheif-js/libheif-wasm/libheif.js?url';
import wasmUrl from 'libheif-js/libheif-wasm/libheif.wasm?url';
import { displayP3ToSrgb, usesDisplayP3 } from './lib/displayP3';

interface HeifImage {
  get_width(): number;
  get_height(): number;
  is_primary(): boolean;
  display(target: { data: Uint8ClampedArray; width: number; height: number }, done: (result: unknown) => void): void;
}

interface Libheif {
  HeifDecoder: new () => { decode(file: ArrayBuffer): HeifImage[] };
}

async function fetchOk(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

/**
 * libheif is under the LGPL, so it is served exactly as published, in files of
 * its own that can be replaced. It only defines a variable, so it is given an
 * export here to load it as a module.
 */
async function loadLibrary(): Promise<Libheif> {
  const [code, wasmBinary] = await Promise.all([
    fetchOk(libraryUrl).then((r) => r.text()),
    fetchOk(wasmUrl).then((r) => r.arrayBuffer()),
  ]);
  const url = URL.createObjectURL(new Blob([code, '\nexport default libheif;'], { type: 'text/javascript' }));
  try {
    const { default: create } = await import(/* @vite-ignore */ url);
    return await create({ wasmBinary });
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function decode(libheif: Libheif, file: ArrayBuffer): Promise<Blob> {
  const images = new libheif.HeifDecoder().decode(file);
  const image = images.find((candidate) => candidate.is_primary()) ?? images[0];
  if (!image) throw new Error('No image found');
  const width = image.get_width();
  const height = image.get_height();
  const pixels = new ImageData(width, height);
  await new Promise<void>((resolve, reject) => {
    image.display({ data: pixels.data, width, height }, (result) => (result ? resolve() : reject(new Error('Not decoded'))));
  });
  if (usesDisplayP3(new Uint8Array(file))) displayP3ToSrgb(pixels.data);

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.putImageData(pixels, 0, 0);
  return canvas.convertToBlob({ type: 'image/png' });
}

let library: Promise<Libheif> | null = null;

self.onmessage = async ({ data: { id, file } }: MessageEvent<{ id: number; file: Blob }>) => {
  const reply = (message: object) => (self as unknown as Worker).postMessage({ id, ...message });
  let libheif: Libheif;
  try {
    libheif = await (library ??= loadLibrary());
  } catch {
    library = null;
    reply({ error: 'load' });
    return;
  }
  try {
    reply({ blob: await decode(libheif, await file.arrayBuffer()) });
  } catch {
    reply({ error: 'unreadable' });
  }
};
