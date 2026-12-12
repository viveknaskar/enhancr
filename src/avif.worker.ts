import encode from '@jsquash/avif/encode.js';

interface Job {
  id: number;
  width: number;
  height: number;
  pixels: ArrayBuffer;
  /** 0 to 100. */
  quality: number;
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  const { id, width, height, pixels, quality } = data;
  try {
    const buffer = await encode(new ImageData(new Uint8ClampedArray(pixels), width, height), { quality });
    (self as unknown as Worker).postMessage({ id, buffer }, [buffer]);
  } catch (error) {
    (self as unknown as Worker).postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
