import { beforeEach } from 'vitest';
import '@testing-library/jest-dom';

// jsdom has no layout or canvas. Stub both so the preview and overlays can mount;
// drawing itself is skipped when there is no 2D context.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
HTMLCanvasElement.prototype.getContext = () => null;
Element.prototype.setPointerCapture = () => {};

// Newer Node versions have their own localStorage, which hides jsdom's and needs
// a file to work. Use a plain one, emptied so settings don't carry over between tests.
const saved = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => { saved.set(key, value); },
  },
});
beforeEach(() => saved.clear());

// jsdom can't show a modal dialog, so open and close it the simple way.
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () { this.open = false; };
