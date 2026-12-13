import { useEffect, useRef, useState } from 'react';
import { applyFilters } from '../lib/pixelFilters';
import { processPixels } from '../lib/pixelWorker';
import { ImageEdits, fillBackground, renderImage } from '../lib/renderImage';

/** Wait for a pause in slider movement before starting the slower noise reduction pass. */
const DENOISE_DELAY_MS = 120;

interface Props {
  src: string;
  edits: ImageEdits;
  background?: string;
}

export function ImagePreview({ src, edits, background }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The loaded image and the src it came from: until a new src loads, the canvas keeps its last frame.
  const [loaded, setLoaded] = useState<{ src: string; img: HTMLImageElement } | null>(null);
  const image = loaded?.src === src ? loaded.img : null;
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let current = true;
    const img = new Image();
    img.onload = () => { if (current) setLoaded({ src, img }); };
    img.src = src;
    return () => { current = false; };
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const update = () => setBox({ w: canvas.clientWidth, h: canvas.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const { hidden, crop, resize, rotation, flipH, flipV, straighten, filters } = edits;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || !box.w || !box.h) return;

    const abort = new AbortController();
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1;
      const rendered = renderImage(canvas, image, { hidden, crop, resize, rotation, flipH, flipV, straighten, filters }, {
        maxSize: { w: box.w * dpr, h: box.h * dpr },
      });
      if (!rendered) return;
      const { ctx, pendingFilters } = rendered;
      const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height);

      // The preview is small, so pixel filters can run right here.
      if (pendingFilters) {
        const data = pixels();
        applyFilters(data.data, data.width, data.height, pendingFilters);
        ctx.putImageData(data, 0, 0);
      }
      fillBackground(ctx, background);

      if (filters.denoise > 0) {
        timer = window.setTimeout(() => {
          processPixels(pixels(), { denoise: filters.denoise / 100 }, abort.signal)
            .then((result) => { if (!abort.signal.aborted) ctx.putImageData(result, 0, 0); })
            .catch(() => { /* Keep the preview without noise reduction; the export reports errors. */ });
        }, DENOISE_DELAY_MS);
      }
    });

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [image, box, hidden, crop, resize, rotation, flipH, flipV, straighten, filters, background]);

  return <canvas ref={canvasRef} role="img" aria-label="Preview" className="h-full w-full object-contain" />;
}
