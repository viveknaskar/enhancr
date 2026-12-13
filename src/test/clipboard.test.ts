import { describe, it, expect, vi, afterEach } from 'vitest';
import { canCopyImages, copyImage, pastedFiles } from '../lib/clipboard';

afterEach(() => { vi.unstubAllGlobals(); });

const data = (files: File[]) => ({ files }) as unknown as DataTransfer;
const png = new File(['x'], 'image.png', { type: 'image/png' });

describe('pastedFiles', () => {
  it('picks every image from what was pasted', () => {
    expect(pastedFiles(data([new File(['t'], 'a.txt', { type: 'text/plain' }), png, png]))).toEqual([png, png]);
  });

  it('returns another file so it can be explained, and nothing for text', () => {
    const pdf = new File(['p'], 'a.pdf', { type: 'application/pdf' });
    expect(pastedFiles(data([pdf]))).toEqual([pdf]);
    expect(pastedFiles(data([]))).toEqual([]);
    expect(pastedFiles(null)).toEqual([]);
  });
});

describe('copyImage', () => {
  it('hands over the PNG before it is ready, as Safari needs', async () => {
    const write = vi.fn(async () => {});
    vi.stubGlobal('ClipboardItem', class { constructor(public items: Record<string, Promise<Blob>>) {} });
    vi.stubGlobal('navigator', { clipboard: { write } });
    expect(canCopyImages()).toBe(true);
    const blob = new Promise<Blob>(() => {}); // never ready
    await copyImage(blob);
    const [[[item]]] = write.mock.calls as unknown as [[[{ items: Record<string, Promise<Blob>> }]]];
    expect(item.items['image/png']).toBe(blob);
  });

  it('knows when a browser cannot copy images', () => {
    vi.stubGlobal('navigator', {});
    expect(canCopyImages()).toBe(false);
  });
});
