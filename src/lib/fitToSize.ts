export type SizeUnit = 'KB' | 'MB';

/**
 * A size limit in bytes. Some upload forms count a KB as 1,000 bytes and some
 * as 1,024; a file under the smaller count passes both.
 */
export function targetBytes(amount: number, unit: SizeUnit): number {
  return Math.round(amount * (unit === 'KB' ? 1000 : 1_000_000));
}

export interface Fitted {
  blob: Blob;
  /** 1 to 100. */
  quality: number;
  /** False when even the lowest quality is over the limit; `blob` is then the smallest there is. */
  fits: boolean;
}

/** Past this, files grow quickly with nothing to see for it. */
const MAX_QUALITY = 95;
const MIN_QUALITY = 1;
const FIRST_TRY = 60;

/** Each try encodes the whole image, so stop once a file uses this much of the limit. */
const CLOSE_ENOUGH = 0.9;

/** Near the quality a photo was last saved at, its size barely changes, so a small saving can cost a lot of detail. */
const CLOSE_TO_ORIGINAL = 0.99;

/** Points of quality that typically make a file about 2.7 times bigger: a first guess, before two sizes are known. */
const TYPICAL_STEP = 25;

/** After this many guesses, halve the range instead, which can't be fooled by an unusual image. */
const MAX_GUESSES = 5;

/**
 * Find a high quality whose file is no larger than `limit` bytes. Sizes grow
 * roughly exponentially with quality, so each try is guessed from the last ones.
 */
export async function fitToSize(
  encode: (quality: number) => Promise<Blob>,
  limit: number,
  signal?: AbortSignal,
  closeEnough = CLOSE_ENOUGH,
): Promise<Fitted> {
  const aim = Math.log(limit * (1 + closeEnough) / 2);
  let under: Fitted | null = null;
  let over: Fitted | null = null;
  let quality = FIRST_TRY;

  for (let tries = 1; ; tries += 1) {
    const blob = await encode(quality);
    if (signal?.aborted) throw new DOMException('No longer needed', 'AbortError');
    const result: Fitted = { blob, quality, fits: blob.size <= limit };
    if (result.fits) under = result;
    else over = result;

    const low = under ? under.quality + 1 : MIN_QUALITY;
    const high = over ? over.quality - 1 : MAX_QUALITY;
    if (low > high || (result.fits && blob.size >= limit * closeEnough)) return under ?? result;

    let guess = (low + high) / 2;
    if (tries <= MAX_GUESSES) {
      const size = Math.log(Math.max(1, blob.size));
      const step = under && over
        ? (over.quality - under.quality) / (Math.log(over.blob.size) - Math.log(Math.max(1, under.blob.size)))
        : TYPICAL_STEP;
      guess = quality + (aim - size) * step;
    }
    quality = Math.min(high, Math.max(low, Math.round(guess)));
  }
}

/**
 * Fit under `limit` without growing past `original`, the size of a source in the
 * same format, or null. A well-compressed source would otherwise be saved at a
 * higher quality than it has, which adds bytes and no detail.
 */
export async function fitReduced(
  encode: (quality: number) => Promise<Blob>,
  limit: number,
  original: number | null,
  signal?: AbortSignal,
): Promise<Fitted> {
  if (original !== null && original < limit) {
    const result = await fitToSize(encode, original, signal, CLOSE_TO_ORIGINAL);
    if (result.fits) return result;
  }
  return fitToSize(encode, limit, signal);
}
