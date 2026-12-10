import '@testing-library/jest-dom';

// jsdom has no layout or canvas. Stub both so the preview and overlays can mount;
// drawing itself is skipped when there is no 2D context.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
HTMLCanvasElement.prototype.getContext = () => null;
