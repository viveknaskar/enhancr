/*
 * Temperature and tone adjustments, shared by the SVG filter the canvas uses
 * and the pixel code for browsers whose canvas ignores filters.
 */

/** Points on the tone curve. SVG and the pixel code both interpolate linearly between them. */
const SAMPLES = 33;

/**
 * How far the strongest setting moves a tone, as a fraction of full range.
 * Above about 0.148 the curve would turn back on itself near black or white.
 */
const STRENGTH = 0.14;

// Bumps that peak at 1 for shadows (a third of the way up) and highlights (two thirds), and are 0 at black and white.
const shadowBump = (x: number) => 6.75 * x * (1 - x) ** 2;
const highlightBump = (x: number) => 6.75 * x * x * (1 - x);

/** The tone curve for shadows and highlights from −100 to 100, as evenly spaced samples from black to white. */
export function toneCurve(shadows: number, highlights: number): number[] {
  return Array.from({ length: SAMPLES }, (_, i) => {
    const x = i / (SAMPLES - 1);
    return x + STRENGTH * ((shadows / 100) * shadowBump(x) + (highlights / 100) * highlightBump(x));
  });
}

/** A tone from 0 to 1 through the curve, as SVG's feComponentTransfer table does it. */
export function applyCurve(value: number, curve: number[]): number {
  const n = curve.length - 1;
  const at = Math.min(n - 1, Math.floor(value * n));
  return curve[at] + (value * n - at) * (curve[at + 1] - curve[at]);
}

/** Red, green, and blue gains for a temperature from −100 (cooler) to 100 (warmer). */
export function temperatureGains(temperature: number): [number, number, number] {
  const t = (temperature / 100) * 0.12;
  return [1 + t, 1, 1 - t];
}
