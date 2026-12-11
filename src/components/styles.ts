/** Shared class lists, so every button and field looks and sizes the same. */
const button = 'inline-flex items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed';

export const secondaryButton = `${button} h-9 px-3 bg-raised text-ink hover:bg-raised-hover disabled:text-ink-3 disabled:hover:bg-raised aria-pressed:bg-selected`;

export const primaryButton = `${button} h-9 px-4 font-semibold bg-accent text-accent-ink hover:bg-accent-hover disabled:bg-raised disabled:text-ink-3`;

export const field = 'h-9 w-full rounded-lg border border-line bg-field px-3 text-sm text-ink placeholder:text-ink-2 outline-none focus:border-accent transition-colors';

export const fieldLabel = 'mb-1.5 block text-xs text-ink-2';

export const hint = 'text-xs leading-relaxed text-ink-2';
