/**
 * iPhones save photos in Display P3, a wider colour range than sRGB. The HEIC
 * decoder returns their numbers as they are, which look dull if read as sRGB.
 */

const text = (s: string) => [...s].map((c) => c.charCodeAt(0));
const COLR = text('colr');
const NAME = text('Display P3');
const NAME_UTF16 = NAME.flatMap((c) => [0, c]);
/** How the standard for video colours numbers Display P3's primaries. */
const P3_PRIMARIES = 12;

function matches(bytes: Uint8Array, at: number, pattern: number[]) {
  return pattern.every((value, i) => bytes[at + i] === value);
}

function contains(bytes: Uint8Array, start: number, end: number, pattern: number[]) {
  for (let at = start; at <= end - pattern.length; at += 1) if (matches(bytes, at, pattern)) return true;
  return false;
}

/** Whether a HEIC file's colour details, kept in `colr` boxes, say Display P3. */
export function usesDisplayP3(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // A box is its size, its name, then its contents.
  for (let at = bytes.indexOf(COLR[0], 4); at !== -1 && at + 8 <= bytes.length; at = bytes.indexOf(COLR[0], at + 1)) {
    if (!matches(bytes, at, COLR)) continue;
    const end = at - 4 + view.getUint32(at - 4);
    if (end > bytes.length || end < at + 8) continue;
    const kind = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (kind === 'nclx' && end >= at + 10 && view.getUint16(at + 8) === P3_PRIMARIES) return true;
    if ((kind === 'prof' || kind === 'rICC') && (contains(bytes, at + 8, end, NAME) || contains(bytes, at + 8, end, NAME_UTF16))) return true;
  }
  return false;
}

const STEPS = 16384;

/** Convert RGBA pixels in place. Colours sRGB can't show become the nearest it can. */
export function displayP3ToSrgb(pixels: Uint8ClampedArray) {
  // Both use the same curve between stored numbers and light.
  const toLight = Float32Array.from({ length: 256 }, (_, i) => {
    const v = i / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const toStored = Uint8Array.from({ length: STEPS + 1 }, (_, i) => {
    const v = i / STEPS;
    return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
  });
  const store = (light: number) => toStored[light <= 0 ? 0 : light >= 1 ? STEPS : Math.round(light * STEPS)];

  for (let i = 0; i < pixels.length; i += 4) {
    const r = toLight[pixels[i]];
    const g = toLight[pixels[i + 1]];
    const b = toLight[pixels[i + 2]];
    pixels[i] = store(1.2249402 * r - 0.2249402 * g);
    pixels[i + 1] = store(-0.0420570 * r + 1.0420570 * g);
    pixels[i + 2] = store(-0.0196376 * r - 0.0786361 * g + 1.0982737 * b);
  }
}
