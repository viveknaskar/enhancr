import { readableImage } from './heic';
import { unreadableMessage } from './unreadable';

/** Open a file, pass the image to `work`, then let go of the file. */
export async function withImage<T>(file: File, work: (img: HTMLImageElement) => T | Promise<T>): Promise<T> {
  const url = URL.createObjectURL(await readableImage(file));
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
