import { useState, useCallback } from 'react';
import { ResizeMode, ResizeState, ResizeUnit } from '../types';

/**
 * Without `defaultPercent`, resize starts off at the image's original size.
 * With it, resize starts on at that percentage (used by Reduce mode).
 */
export function useResize(defaultPercent?: number) {
  const [enabled, setEnabled] = useState(defaultPercent !== undefined);
  const [width, setWidth] = useState(defaultPercent ?? 0);
  const [height, setHeight] = useState(defaultPercent ?? 0);
  const [unit, setUnit] = useState<ResizeUnit>(defaultPercent !== undefined ? '%' : 'px');
  const [mode, setMode] = useState<ResizeMode>('fit');
  const [lockAspect, setLockAspect] = useState(true);
  const [originalDimensions, setOriginalDimensions] = useState<{ w: number; h: number } | null>(null);

  /** Call when a new image is loaded to set baseline dimensions. */
  const init = useCallback((w: number, h: number) => {
    setOriginalDimensions({ w, h });
    setUnit(defaultPercent !== undefined ? '%' : 'px');
    setWidth(defaultPercent ?? w);
    setHeight(defaultPercent ?? h);
    setEnabled(defaultPercent !== undefined);
  }, [defaultPercent]);

  const reset = useCallback(() => {
    setEnabled(false);
    setUnit('px');
    if (originalDimensions) {
      setWidth(originalDimensions.w);
      setHeight(originalDimensions.h);
    }
  }, [originalDimensions]);

  const handleWidthChange = useCallback((val: number) => {
    setWidth(val);
    if (lockAspect && originalDimensions && val > 0) {
      setHeight(unit === '%' ? val : Math.round((val * originalDimensions.h) / originalDimensions.w));
    }
  }, [lockAspect, originalDimensions, unit]);

  const handleHeightChange = useCallback((val: number) => {
    setHeight(val);
    if (lockAspect && originalDimensions && val > 0) {
      setWidth(unit === '%' ? val : Math.round((val * originalDimensions.w) / originalDimensions.h));
    }
  }, [lockAspect, originalDimensions, unit]);

  const handleUnitChange = useCallback((newUnit: ResizeUnit) => {
    setUnit(newUnit);
    if (newUnit === '%') {
      setWidth(100);
      setHeight(100);
    } else if (originalDimensions) {
      setWidth(originalDimensions.w);
      setHeight(originalDimensions.h);
    }
  }, [originalDimensions]);

  const getOutputDimensions = useCallback((rotation: number, base?: { w: number; h: number }) => {
    const src = base ?? originalDimensions;
    if (!src) return null;
    let outW = src.w;
    let outH = src.h;

    if (enabled) {
      if (unit === '%') {
        outW = Math.round(src.w * width / 100);
        outH = Math.round(src.h * height / 100);
      } else {
        const tw = width || src.w;
        const th = height || src.h;
        if (mode === 'stretch' || mode === 'crop') {
          outW = tw; outH = th;
        } else {
          const scale = Math.min(tw / src.w, th / src.h);
          outW = Math.round(src.w * scale);
          outH = Math.round(src.h * scale);
        }
      }
    }

    return rotation === 90 || rotation === 270 ? { w: outH, h: outW } : { w: outW, h: outH };
  }, [originalDimensions, enabled, unit, width, height, mode]);

  /** Scale both sides to `percent` of the original. */
  const setPercent = useCallback((percent: number) => {
    setEnabled(true);
    setUnit('%');
    setWidth(percent);
    setHeight(percent);
    setLockAspect(true);
  }, []);

  /** Set an exact size, filled by trimming the edges rather than stretching. */
  const setSize = useCallback((w: number, h: number) => {
    setEnabled(true);
    setUnit('px');
    setWidth(w);
    setHeight(h);
    setMode('crop');
    setLockAspect(false);
  }, []);

  const restoreResize = useCallback((state: ResizeState) => {
    setEnabled(state.enabled);
    setWidth(state.width);
    setHeight(state.height);
    setUnit(state.unit);
    setMode(state.mode);
    setLockAspect(state.lockAspect);
  }, []);

  return {
    enabled, setEnabled,
    width, height, unit, mode, setMode,
    lockAspect, setLockAspect,
    originalDimensions,
    init, reset,
    handleWidthChange, handleHeightChange, handleUnitChange,
    getOutputDimensions, restoreResize, setPercent, setSize,
  };
}
