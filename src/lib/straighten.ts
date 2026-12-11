/**
 * How much to enlarge a w × h image turned by `degrees`, so that it still
 * covers its own frame with no empty corners.
 */
export function straightenScale(degrees: number, w: number, h: number): number {
  const angle = (Math.abs(degrees) * Math.PI) / 180;
  if (angle === 0) return 1;
  return Math.cos(angle) + Math.max(w / h, h / w) * Math.sin(angle);
}
