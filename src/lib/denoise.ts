/** Run noise reduction in a worker. Aborting stops the worker and leaves the promise pending. */
export function denoise(imageData: ImageData, strength: number, signal: AbortSignal): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../denoise.worker.ts', import.meta.url), { type: 'module' });
    signal.addEventListener('abort', () => worker.terminate(), { once: true });
    worker.onmessage = (e) => {
      worker.terminate();
      resolve(new ImageData(e.data.data, imageData.width, imageData.height));
    };
    worker.onerror = (e) => { worker.terminate(); reject(e); };
    const copy = new Uint8ClampedArray(imageData.data);
    worker.postMessage({ data: copy, width: imageData.width, height: imageData.height, strength }, [copy.buffer]);
  });
}
