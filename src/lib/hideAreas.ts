import type { CropRect, HiddenArea, HideStyle } from '../types';

/** Squares along the longer side when pixelating: few enough that a face can't be made out. */
const PIXELATE_CELLS = 8;
/** The same for blurring, whose cells are then mixed with their neighbours. */
const BLUR_CELLS = 12;

/** The pixels an area touches, rounded outwards so none of its edge is left showing. */
export function pixelRect({ x, y, w, h }: CropRect, width: number, height: number) {
  // The small allowance keeps 0.2 + 0.1 from counting as just past 0.3.
  const left = Math.max(0, Math.min(width - 1, Math.floor(x * width + 1e-6)));
  const top = Math.max(0, Math.min(height - 1, Math.floor(y * height + 1e-6)));
  const right = Math.max(left + 1, Math.min(width, Math.ceil((x + w) * width - 1e-6)));
  const bottom = Math.max(top + 1, Math.min(height, Math.ceil((y + h) * height - 1e-6)));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Average colours in a grid of cells, weighted by opacity: red, green, blue, then opacity. */
function averageCells(px: Uint8ClampedArray, w: number, h: number, cols: number, rows: number) {
  const sums = new Float64Array(cols * rows * 4);
  const counts = new Float64Array(cols * rows);
  for (let y = 0; y < h; y += 1) {
    const row = Math.floor((y * rows) / h) * cols;
    for (let x = 0; x < w; x += 1) {
      const cell = row + Math.floor((x * cols) / w);
      const i = (y * w + x) * 4;
      const a = px[i + 3];
      sums[cell * 4] += px[i] * a;
      sums[cell * 4 + 1] += px[i + 1] * a;
      sums[cell * 4 + 2] += px[i + 2] * a;
      sums[cell * 4 + 3] += a;
      counts[cell] += 1;
    }
  }
  // Colours stay multiplied by opacity, so clear pixels can't tint what they are mixed with.
  return sums.map((sum, i) => sum / counts[i >> 2]);
}

/** Mix each cell with those around it. */
function soften(cells: Float64Array, cols: number, rows: number) {
  return cells.map((_, i) => {
    const cell = i >> 2;
    const cx = cell % cols;
    const cy = (cell - cx) / cols;
    let sum = 0;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const x = Math.max(0, Math.min(cols - 1, cx + dx));
        const y = Math.max(0, Math.min(rows - 1, cy + dy));
        sum += cells[(y * cols + x) * 4 + (i & 3)];
      }
    }
    return sum / 9;
  });
}

/**
 * Pixelate or blur RGBA pixels in place. Only a few averages of the original
 * are kept, and everything is redrawn from those. Done in code because Safari's
 * canvas ignores blur filters.
 */
export function scramble(px: Uint8ClampedArray, w: number, h: number, style: Exclude<HideStyle, 'cover'>) {
  const cell = Math.max(w, h) / (style === 'blur' ? BLUR_CELLS : PIXELATE_CELLS);
  const cols = Math.max(1, Math.min(w, Math.round(w / cell)));
  const rows = Math.max(1, Math.min(h, Math.round(h / cell)));
  const averages = averageCells(px, w, h, cols, rows);
  const cells = style === 'blur' ? soften(averages, cols, rows) : averages;

  for (let y = 0; y < h; y += 1) {
    // Where this pixel falls between the middles of two rows of cells
    const fy = Math.max(0, Math.min(rows - 1, ((y + 0.5) * rows) / h - 0.5));
    const y0 = style === 'blur' ? Math.floor(fy) : Math.floor((y * rows) / h);
    const y1 = Math.min(rows - 1, y0 + 1);
    const ty = style === 'blur' ? fy - y0 : 0;
    for (let x = 0; x < w; x += 1) {
      const fx = Math.max(0, Math.min(cols - 1, ((x + 0.5) * cols) / w - 0.5));
      const x0 = style === 'blur' ? Math.floor(fx) : Math.floor((x * cols) / w);
      const x1 = Math.min(cols - 1, x0 + 1);
      const tx = style === 'blur' ? fx - x0 : 0;
      const at = (channel: number) =>
        (cells[(y0 * cols + x0) * 4 + channel] * (1 - tx) + cells[(y0 * cols + x1) * 4 + channel] * tx) * (1 - ty)
        + (cells[(y1 * cols + x0) * 4 + channel] * (1 - tx) + cells[(y1 * cols + x1) * 4 + channel] * tx) * ty;
      const i = (y * w + x) * 4;
      const a = at(3);
      px[i] = a > 0 ? at(0) / a : 0;
      px[i + 1] = a > 0 ? at(1) / a : 0;
      px[i + 2] = a > 0 ? at(2) / a : 0;
      px[i + 3] = a;
    }
  }
}

/** Hide areas of what is drawn on a canvas that shows the whole photo. */
export function paintHidden(ctx: CanvasRenderingContext2D, areas: HiddenArea[]) {
  const { width, height } = ctx.canvas;
  for (const area of areas) {
    const { x, y, w, h } = pixelRect(area, width, height);
    if (area.style === 'cover') {
      ctx.fillStyle = '#000';
      ctx.fillRect(x, y, w, h);
    } else {
      const pixels = ctx.getImageData(x, y, w, h);
      scramble(pixels.data, w, h, area.style);
      ctx.putImageData(pixels, x, y);
    }
  }
}
