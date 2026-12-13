import { isHeic } from './heic';

/** The files someone pasted: the images if there are any, else whatever was there, so it can be explained. Empty for text. */
export function pastedFiles(data: DataTransfer | null): File[] {
  const files = Array.from(data?.files ?? []);
  const images = files.filter((file) => file.type.startsWith('image/') || isHeic(file));
  return images.length > 0 ? images : files;
}

export function canCopyImages(): boolean {
  return typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
}

/**
 * Copy a PNG, the one image type every clipboard takes. Call this directly
 * from the click or key press with the image still on its way: Safari refuses
 * a copy that starts later.
 */
export async function copyImage(png: Promise<Blob>): Promise<void> {
  png.catch(() => { /* The clipboard reports this as its own failure. */ });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}
