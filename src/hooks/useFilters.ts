import { useState, useCallback } from 'react';
import { FilterState, FILTER_DEFAULTS } from '../types';
import { temperatureGains, toneCurve } from '../lib/tone';

/** Temperature and tones as an SVG filter, worked in sRGB to match the pixel code. */
function toneFilter(f: FilterState): string {
  if (f.temperature === 0 && f.shadows === 0 && f.highlights === 0) return '';
  const [r, g, b] = temperatureGains(f.temperature);
  const table = toneCurve(f.shadows, f.highlights).map((v) => v.toFixed(5)).join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><filter id="tone" color-interpolation-filters="sRGB">`
    + `<feColorMatrix type="matrix" values="${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/>`
    + `<feComponentTransfer><feFuncR type="table" tableValues="${table}"/><feFuncG type="table" tableValues="${table}"/><feFuncB type="table" tableValues="${table}"/></feComponentTransfer>`
    + '</filter></svg>';
  return `url(data:image/svg+xml;base64,${btoa(svg)}#tone)`;
}

export function buildFilterString(f: FilterState): string {
  const sharpen =
    f.sharpen > 0
      ? `url(data:image/svg+xml;base64,${btoa(`
    <svg xmlns="http://www.w3.org/2000/svg">
      <filter id="sharpen">
        <feConvolveMatrix order="3" preserveAlpha="true" kernelMatrix="
          0 -${f.sharpen} 0
          -${f.sharpen} ${1 + 4 * f.sharpen} -${f.sharpen}
          0 -${f.sharpen} 0
        "/>
      </filter>
    </svg>
  `)}#sharpen)`
      : '';
  return `brightness(${f.brightness}%) contrast(${f.contrast}%) ${toneFilter(f)} saturate(${f.saturation}%) sepia(${f.sepia}%) grayscale(${f.grayscale}%) blur(${f.blur}px) ${sharpen}`.replace(/\s+/g, ' ').trim();
}

export function useFilters() {
  const [filters, setFilters] = useState<FilterState>(FILTER_DEFAULTS);

  const setFilter = useCallback((key: keyof FilterState, value: number) =>
    setFilters((prev) => ({ ...prev, [key]: value })), []);

  const reset = useCallback(() => setFilters(FILTER_DEFAULTS), []);

  const restoreFilters = useCallback((state: FilterState) => setFilters(state), []);

  return { filters, setFilter, reset, restoreFilters };
}
