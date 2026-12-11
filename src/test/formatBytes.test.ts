import { describe, it, expect } from 'vitest';
import { formatBytes } from '../lib/formatBytes';

describe('formatBytes', () => {
  it.each([
    [512, '512 B'],
    [2048, '2.0 KB'],
    [640 * 1024, '640 KB'],
    [2.45 * 1024 * 1024, '2.5 MB'],
  ])('%d bytes reads as %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});
