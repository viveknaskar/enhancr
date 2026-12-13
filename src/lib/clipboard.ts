/** The file someone pasted: an image if there is one, else the first file, else null for text. */
export function pastedFile(data: DataTransfer | null): File | null {
  const files = Array.from(data?.files ?? []);
  return files.find((file) => file.type.startsWith('image/')) ?? files[0] ?? null;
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
