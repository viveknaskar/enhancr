import type { FilterState } from '../types';
import { applyCurve, temperatureGains, toneCurve } from './tone';

/**
 * The image filters as plain pixel math, for browsers whose canvas ignores
 * `ctx.filter`. Each step follows the CSS Filter Effects definition, so the
 * result matches what Chrome draws with canvas filters.
 */

type Matrix = [number, number, number, number, number, number, number, number, number];

const saturateMatrix = (s: number): Matrix => [
  0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
  0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
  0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
];

const sepiaMatrix = (a: number): Matrix => {
  const k = 1 - a;
  return [
    0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k,
    0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k,
    0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k,
  ];
};

const grayscaleMatrix = (a: number): Matrix => {
  const k = 1 - a;
  return [
    0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k,
    0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k,
    0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k,
  ];
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function applyColor(data: Uint8ClampedArray, f: FilterState) {
  const brightness = f.brightness / 100;
  const contrast = f.contrast / 100;
  const matrices: Matrix[] = [];
  if (f.saturation !== 100) matrices.push(saturateMatrix(f.saturation / 100));
  if (f.sepia !== 0) matrices.push(sepiaMatrix(f.sepia / 100));
  if (f.grayscale !== 0) matrices.push(grayscaleMatrix(f.grayscale / 100));
  const toned = f.temperature !== 0 || f.shadows !== 0 || f.highlights !== 0;
  const [tr, tg, tb] = temperatureGains(f.temperature);
  const curve = toneCurve(f.shadows, f.highlights);
  if (brightness === 1 && contrast === 1 && !toned && matrices.length === 0) return;

  for (let i = 0; i < data.length; i += 4) {
    let r = clamp01((data[i] / 255) * brightness);
    let g = clamp01((data[i + 1] / 255) * brightness);
    let b = clamp01((data[i + 2] / 255) * brightness);
    r = clamp01((r - 0.5) * contrast + 0.5);
    g = clamp01((g - 0.5) * contrast + 0.5);
    b = clamp01((b - 0.5) * contrast + 0.5);
    if (toned) {
      r = clamp01(applyCurve(clamp01(r * tr), curve));
      g = clamp01(applyCurve(clamp01(g * tg), curve));
      b = clamp01(applyCurve(clamp01(b * tb), curve));
    }
    for (const m of matrices) {
      const nr = clamp01(m[0] * r + m[1] * g + m[2] * b);
      const ng = clamp01(m[3] * r + m[4] * g + m[5] * b);
      const nb = clamp01(m[6] * r + m[7] * g + m[8] * b);
      r = nr; g = ng; b = nb;
    }
    data[i] = r * 255;
    data[i + 1] = g * 255;
    data[i + 2] = b * 255;
  }
}

/** Widths of three box blurs that together approximate a Gaussian blur. */
function boxSizes(sigma: number): number[] {
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1);
  let lower = Math.floor(ideal);
  if (lower % 2 === 0) lower -= 1;
  const upper = lower + 2;
  const m = Math.round((12 * sigma * sigma - 3 * lower * lower - 12 * lower - 9) / (-4 * lower - 4));
  return [0, 1, 2].map((i) => (i < m ? lower : upper));
}

/** One box blur pass along rows or columns. Pixels past the edge count as transparent, as CSS blur treats them. */
function boxPass(src: Float32Array, dst: Float32Array, w: number, h: number, radius: number, horizontal: boolean) {
  const lines = horizontal ? h : w;
  const length = horizontal ? w : h;
  const step = horizontal ? 4 : w * 4;
  const size = radius * 2 + 1;
  for (let line = 0; line < lines; line++) {
    const start = horizontal ? line * w * 4 : line * 4;
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let k = 0; k <= radius && k < length; k++) sum += src[start + k * step + c];
      for (let x = 0; x < length; x++) {
        dst[start + x * step + c] = sum / size;
        const add = x + radius + 1;
        const remove = x - radius;
        if (add < length) sum += src[start + add * step + c];
        if (remove >= 0) sum -= src[start + remove * step + c];
      }
    }
  }
}

function applyBlur(data: Uint8ClampedArray, w: number, h: number, sigma: number) {
  if (sigma <= 0) return;
  const a = new Float32Array(data.length);
  const b = new Float32Array(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3] / 255;
    a[i] = data[i] * alpha;
    a[i + 1] = data[i + 1] * alpha;
    a[i + 2] = data[i + 2] * alpha;
    a[i + 3] = data[i + 3];
  }
  for (const size of boxSizes(sigma)) {
    const radius = (size - 1) / 2;
    boxPass(a, b, w, h, radius, true);
    boxPass(b, a, w, h, radius, false);
  }
  for (let i = 0; i < data.length; i += 4) {
    const alpha = a[i + 3];
    const scale = alpha > 0 ? 255 / alpha : 0;
    data[i] = a[i] * scale;
    data[i + 1] = a[i + 1] * scale;
    data[i + 2] = a[i + 2] * scale;
    data[i + 3] = alpha;
  }
}

const TO_LINEAR = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toSrgb = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** The sharpen kernel, worked in linear light like SVG's feConvolveMatrix, with edges repeated. */
function applySharpen(data: Uint8ClampedArray, w: number, h: number, amount: number) {
  if (amount <= 0) return;
  const lin = new Float32Array(w * h * 3);
  for (let p = 0, i = 0; p < lin.length; p += 3, i += 4) {
    lin[p] = TO_LINEAR[data[i]];
    lin[p + 1] = TO_LINEAR[data[i + 1]];
    lin[p + 2] = TO_LINEAR[data[i + 2]];
  }
  const centre = 1 + 4 * amount;
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w;
    const down = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const left = Math.max(0, x - 1);
      const right = Math.min(w - 1, x + 1);
      const p = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) {
        const v = centre * lin[p + c]
          - amount * (lin[(up + x) * 3 + c] + lin[(down + x) * 3 + c] + lin[(y * w + left) * 3 + c] + lin[(y * w + right) * 3 + c]);
        data[(y * w + x) * 4 + c] = toSrgb(clamp01(v));
      }
    }
  }
}

/** Apply every filter in the same order as the CSS filter string, in place. */
export function applyFilters(data: Uint8ClampedArray, width: number, height: number, filters: FilterState) {
  applyColor(data, filters);
  applyBlur(data, width, height, filters.blur);
  applySharpen(data, width, height, filters.sharpen);
}

/** Blend each pixel toward the median of its 3 × 3 neighbourhood, in place. */
export function medianDenoise(data: Uint8ClampedArray, width: number, height: number, strength: number) {
  const src = new Uint8ClampedArray(data);
  const values = new Uint8Array(9);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            // Insertion sort as we go: at most nine values
            const v = src[(ny * width + nx) * 4 + c];
            let k = n++;
            while (k > 0 && values[k - 1] > v) { values[k] = values[k - 1]; k--; }
            values[k] = v;
          }
        }
        data[i + c] = src[i + c] * (1 - strength) + values[n >> 1] * strength;
      }
    }
  }
}
