import { useEffect, useState } from 'react';

interface Options {
  enabled: boolean;
  /** Renders the image to download. */
  render: () => Promise<HTMLCanvasElement>;
  mime: string;
  quality?: number;
  /** Wait for a pause in changes before encoding, which is slow for large images. */
  delay?: number;
}

interface EncodedPreview {
  size: number | null;
  url: string | null;
}

const NONE: EncodedPreview = { size: null, url: null };

/**
 * Encodes the image as it will be downloaded, so people can see its size and
 * any loss of quality. The last result stays until a newer one is ready.
 */
export function useEncodedPreview({ enabled, render, mime, quality, delay = 400 }: Options): EncodedPreview {
  const [result, setResult] = useState<EncodedPreview>(NONE);

  useEffect(() => {
    if (!enabled) {
      setResult(NONE);
      return;
    }
    let current = true;
    const timer = window.setTimeout(() => {
      render()
        .then((canvas) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality)))
        .then((blob) => { if (current && blob) setResult({ size: blob.size, url: URL.createObjectURL(blob) }); })
        .catch(() => { /* Leave the last result; a download reports any error. */ });
    }, delay);
    return () => { current = false; window.clearTimeout(timer); };
  }, [enabled, render, mime, quality, delay]);

  // Each file is released once a newer one replaces it, or on unmount.
  useEffect(() => {
    const { url } = result;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [result]);

  return result;
}
