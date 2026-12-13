import { RefObject, useLayoutEffect, useState } from 'react';
import type { ImageBounds } from './useCrop';

function fit(container: HTMLElement, natW: number, natH: number): ImageBounds {
  const cW = container.clientWidth;
  const cH = container.clientHeight;
  if (natW === 0 || natH === 0) return { x: 0, y: 0, w: cW, h: cH };
  const scale = Math.min(cW / natW, cH / natH);
  const rW = natW * scale;
  const rH = natH * scale;
  return { x: (cW - rW) / 2, y: (cH - rH) / 2, w: rW, h: rH };
}

/** Where an image of this size appears when fitted inside a container. */
export function useImageBounds(container: RefObject<HTMLElement>, width: number, height: number): ImageBounds {
  const [bounds, setBounds] = useState<ImageBounds>({ x: 0, y: 0, w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const update = () => setBounds(fit(el, width, height));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [container, width, height]);
  return bounds;
}
