import { useEffect, useState } from 'react';

export interface EncodedFile {
  blob: Blob;
  /** The quality found for a target size, from 1 to 100. */
  quality?: number;
  /** False when no quality met the target size. */
  fits?: boolean;
}

type Encode = (canvas: HTMLCanvasElement, mime: string, quality: number | undefined, signal: AbortSignal) => Promise<EncodedFile | null>;

interface Options {
  enabled: boolean;
  /** Renders the image to download. */
  render: () => Promise<HTMLCanvasElement>;
  mime: string;
  quality?: number;
  /** Wait for a pause in changes before encoding, which is slow for large images. */
  delay?: number;
  /** Saves the canvas; `signal` is aborted once the result is no longer wanted. */
  encode?: Encode;
}

const toBlob: Encode = (canvas, mime, quality) =>
  new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && { blob }), mime, quality));

interface EncodedPreview {
  size: number | null;
  url: string | null;
  /** The file itself, or null while it is out of date with the settings. */
  file: EncodedFile | null;
}

interface Result {
  file: EncodedFile;
  url: string;
  /** The settings it was made with. */
  from: Pick<Options, 'render' | 'mime' | 'quality' | 'encode'>;
}

/**
 * Encodes the image as it will be downloaded, so people can see its size and
 * any loss of quality. The last result stays until a newer one is ready.
 */
export function useEncodedPreview({ enabled, render, mime, quality, delay = 400, encode = toBlob }: Options): EncodedPreview {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!enabled) {
      setResult(null);
      return;
    }
    let current = true;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      render()
        .then((canvas) => encode(canvas, mime, quality, abort.signal))
        .then((file) => {
          if (current && file) setResult({ file, url: URL.createObjectURL(file.blob), from: { render, mime, quality, encode } });
        })
        .catch(() => { /* Leave the last result; a download reports any error. */ });
    }, delay);
    return () => { current = false; abort.abort(); window.clearTimeout(timer); };
  }, [enabled, render, mime, quality, delay, encode]);

  // Each file is released once a newer one replaces it, or on unmount.
  useEffect(() => {
    if (!result) return;
    return () => URL.revokeObjectURL(result.url);
  }, [result]);

  if (!result) return { size: null, url: null, file: null };
  const { file, url, from } = result;
  const upToDate = from.render === render && from.mime === mime && from.quality === quality && from.encode === encode;
  return { size: file.blob.size, url, file: upToDate ? file : null };
}
