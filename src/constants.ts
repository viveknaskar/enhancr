/** Minimum crop dimension as a fraction of the image (prevents collapsing to zero). */
export const CROP_MIN_SIZE = 0.02;

/** Minimum size of a hidden area as a fraction of the photo. */
export const HIDE_MIN_SIZE = 0.005;

/** Resize percentage Reduce mode starts with. */
export const REDUCE_DEFAULT_PERCENT = 70;

/** Image types Enhancr tries to open. Only Safari can read TIFF, so the interface doesn't promise it. */
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/tiff', 'image/heic', 'image/heif'];

/** For the file picker, which also needs the names of types a browser doesn't know. */
export const PICKER_ACCEPT = [...ACCEPTED_TYPES, '.heic', '.heif'].join(',');

/** Maximum upload file size in bytes. */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** How many images can be open together, so phones don't run out of memory. */
export const MAX_BATCH = 50;

/** Crop overlay: spread distance for the darkening box-shadow outside the crop box. */
export const CROP_SHADOW_SPREAD = '9999px';

/** Crop overlay: opacity of the dark vignette outside the crop box. */
export const CROP_OVERLAY_OPACITY = 0.55;

/** Crop overlay: opacity of the rule-of-thirds grid lines. */
export const CROP_GRID_OPACITY = 0.35;
