/** Why an image of this type might not open, and what to do about it. */
export function unreadableMessage(type: string): string {
  return type === 'image/tiff'
    ? 'This browser can’t open TIFF images. Use Safari, or save the image as PNG or JPG first.'
    : 'This image couldn’t be opened. It may be damaged, or in a format this browser can’t read.';
}

/** Open a file, pass the image to `work`, then let go of the file. */
export async function withImage<T>(file: File, work: (img: HTMLImageElement) => T | Promise<T>): Promise<T> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(unreadableMessage(file.type)));
      el.src = url;
    });
    return await work(img);
  } finally {
    URL.revokeObjectURL(url);
  }
}
