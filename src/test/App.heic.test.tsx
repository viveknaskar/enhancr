import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import App from '../App';
import { readableImage } from '../lib/heic';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() }, Toaster: () => null }));
vi.mock('../lib/heic', async (original) => ({ ...(await original<typeof import('../lib/heic')>()), readableImage: vi.fn() }));
vi.mock('../lib/thumbnail', () => ({ makeThumbnail: vi.fn(async () => null) }));

const read = vi.mocked(readableImage);
const photo = (name = 'IMG_1.HEIC') => new File(['x'], name); // Many browsers give no type
const paste = (...files: File[]) => fireEvent.paste(document.body, { clipboardData: { files } });
const opened = () => waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());

beforeEach(() => {
  read.mockReset();
  read.mockImplementation(async (file) => (file.name.toLowerCase().endsWith('.heic') ? new Blob(['png'], { type: 'image/png' }) : file));
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    setTimeout(() => this.onload?.(new Event('load')), 0);
  });
  vi.spyOn(Image.prototype, 'width', 'get').mockReturnValue(1200);
  vi.spyOn(Image.prototype, 'height', 'get').mockReturnValue(800);
});
afterEach(() => { vi.restoreAllMocks(); vi.mocked(toast.error).mockClear(); });

describe('App — HEIC photos', () => {
  it('open like any other image, and save as JPG in Auto', async () => {
    render(<App />);
    expect(screen.getByText(/or HEIC up to/)).toBeInTheDocument();
    expect(document.querySelector('input[type="file"]')?.getAttribute('accept')).toMatch(/image\/heic.*\.heic/);
    paste(photo());
    await opened();
    expect(screen.getByRole('textbox', { name: 'File Name' })).toHaveValue('IMG_1');
    expect(screen.getByRole('button', { name: 'Download JPG' })).toBeEnabled();
    fireEvent.click(within(screen.getByRole('group', { name: 'Mode' })).getByRole('button', { name: 'Convert' }));
    expect(screen.getByText('HEIC')).toBeInTheDocument();
  });

  it('say they are opening, since decoding takes a moment', async () => {
    let finish: (blob: Blob) => void = () => {};
    read.mockImplementation(() => new Promise((r) => { finish = r; }));
    render(<App />);
    paste(photo());
    expect(await screen.findByText('Opening photo…')).toBeInTheDocument();
    finish(new Blob(['png']));
    await opened();
    expect(screen.queryByText('Opening photo…')).toBeNull();
  });

  it('explain a photo that cannot be opened, and leave the start screen ready', async () => {
    read.mockRejectedValue(new Error('This image couldn’t be opened.'));
    render(<App />);
    paste(photo());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This image couldn’t be opened.'));
    expect(screen.getByText('Drop or paste images')).toBeInTheDocument();
  });

  it('give way to whatever is opened next', async () => {
    let finishSlow: (blob: Blob) => void = () => {};
    read.mockImplementationOnce(() => new Promise((r) => { finishSlow = r; }));
    render(<App />);
    paste(photo('slow.heic'));
    await screen.findByText('Opening photo…');
    paste(photo('a.heic'), photo('b.heic'));
    finishSlow(new Blob(['png']));
    await new Promise((r) => setTimeout(r, 20));
    expect(within(screen.getByRole('list', { name: 'Images' })).getAllByRole('listitem')).toHaveLength(2);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
