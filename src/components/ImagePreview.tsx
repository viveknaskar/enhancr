import { useEffect, useRef, useState } from 'react';
import { buildFilterString } from '../hooks/useFilters';
import { denoise } from '../lib/denoise';
import { ImageEdits, renderImage, supportsCanvasFilter } from '../lib/renderImage';

/** Wait for a pause in slider movement before starting the slower noise reduction pass. */
const DENOISE_DELAY_MS = 120;

interface Props {
  src: string;
  edits: ImageEdits;
  background?: string;
}

export function ImagePreview({ src, edits, background }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useEffect(() => {
    let current = true;
    const img = new Image();
    img.onload = () => { if (current) setImage(img); };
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

  const { crop, resize, rotation, flipH, flipV, filters } = edits;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !image || !box.w || !box.h) return;

    const abort = new AbortController();
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1;
      const ctx = renderImage(canvas, image, { crop, resize, rotation, flipH, flipV, filters }, {
        background,
        maxSize: { w: box.w * dpr, h: box.h * dpr },
      });
      if (!ctx) return;
      canvas.style.filter = supportsCanvasFilter(ctx) ? '' : buildFilterString(filters);

      if (filters.denoise > 0) {
        timer = window.setTimeout(() => {
          denoise(ctx.getImageData(0, 0, canvas.width, canvas.height), filters.denoise / 100, abort.signal)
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
  }, [image, box, crop, resize, rotation, flipH, flipV, filters, background]);

  return <canvas ref={canvasRef} role="img" aria-label="Preview" className="w-full h-full object-contain" />;
}
