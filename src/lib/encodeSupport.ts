/**
 * Whether this browser's canvas can save `mime`. A canvas that can't quietly
 * saves a PNG instead, so check what comes back rather than trusting the request.
 */
export function canEncode(mime: string): boolean {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  try {
    return canvas.toDataURL(mime).startsWith(`data:${mime}`);
  } catch {
    return false;
  }
}
