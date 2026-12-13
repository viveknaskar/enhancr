/** Why an image of this type might not open, and what to do about it. */
export function unreadableMessage(type: string): string {
  return type === 'image/tiff'
    ? 'This browser can’t open TIFF images. Use Safari, or save the image as PNG or JPG first.'
    : 'This image couldn’t be opened. It may be damaged, or in a format this browser can’t read.';
}
