import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import App from '../App';
import { convertFile } from '../lib/convertFile';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() }, Toaster: () => null }));
vi.mock('../lib/convertFile', () => ({ convertFile: vi.fn() }));
vi.mock('../lib/thumbnail', () => ({ makeThumbnail: vi.fn(async () => null) }));

const image = (name: string, type = 'image/png') => new File(['x'.repeat(2048)], name, { type });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const mode = (name: string) => fireEvent.click(within(screen.getByRole('group', { name: 'Mode' })).getByRole('button', { name }));
const rows = () => within(screen.getByRole('list', { name: 'Images' })).getAllByRole('listitem');
const paste = (...files: File[]) => fireEvent.paste(document.body, { clipboardData: { files } });
const convert = vi.mocked(convertFile);
let saved: string[];

beforeEach(() => {
  saved = [];
  convert.mockReset();
  convert.mockImplementation(async () => new Blob(['y'.repeat(1024)]));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push(this.download); });
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    setTimeout(() => this.onload?.(new Event('load')), 0);
  });
  vi.spyOn(Image.prototype, 'width', 'get').mockReturnValue(1200);
  vi.spyOn(Image.prototype, 'height', 'get').mockReturnValue(800);
});
afterEach(() => { vi.restoreAllMocks(); vi.mocked(toast.error).mockClear(); });

describe('App — several images', () => {
  it('lists files chosen together, with names and sizes', async () => {
    render(<App />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.multiple).toBe(true);
    await userEvent.upload(input, [image('beach.png'), image('dog.png')]);
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toHaveTextContent(/beach\.png.*2\.0 KB/);
    expect(screen.getByText('2 images, 4.0 KB')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /shrink images in your browser/ })).toBeNull();
  });

  it('still opens a single image for editing', async () => {
    render(<App />);
    paste(image('one.png'));
    await waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());
    expect(screen.queryByRole('list', { name: 'Images' })).toBeNull();
  });

  it('adds later files to the list, removes one, and clears', () => {
    render(<App />);
    paste(image('a.png'), image('b.png'));
    paste(image('c.png'));
    expect(rows()).toHaveLength(3);
    fireEvent.click(button('Remove b.png'));
    expect(rows().map((r) => r.textContent).join()).not.toMatch('b.png');
    fireEvent.click(button('Clear'));
    expect(screen.getByText('Drop or paste images')).toBeInTheDocument();
  });

  it('skips files it cannot use and says so, and stops at 50', () => {
    render(<App />);
    paste(image('a.png'), image('b.png'));
    const drop = screen.getByRole('list', { name: 'Images' });
    fireEvent.drop(drop, { dataTransfer: { files: [image('c.png'), image('d.pdf', 'application/pdf')] } });
    expect(rows()).toHaveLength(3);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/^1 file was skipped/));
    paste(...Array.from({ length: 60 }, (_, i) => image(`${i}.png`)));
    expect(rows()).toHaveLength(50);
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/up to 50 images/));
  });

  it('asks before a list replaces an edited image', async () => {
    render(<App />);
    paste(image('one.png'));
    await waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());
    fireEvent.click(button('Flip Horizontal'));
    paste(image('a.png'), image('b.png'));
    expect(screen.queryByRole('list', { name: 'Images' })).toBeNull();
    fireEvent.click(button('Replace Image'));
    expect(rows()).toHaveLength(2);
    expect(button('Undo')).toBeDisabled();
  });

  it.each([['Edit', 'Convert All', 'Convert'], ['Split', 'Reduce All', 'Reduce']])('in %s, says it takes one image and offers %s', (from, action, to) => {
    render(<App />);
    mode(from);
    paste(image('a.png'), image('b.png'));
    expect(screen.getByText(`${from} works on one image at a time.`, { exact: false })).toBeInTheDocument();
    expect(button('Download 2 Images')).toBeDisabled();
    fireEvent.click(button(action));
    expect(button('Download 2 Images')).toBeEnabled();
    expect(within(screen.getByRole('group', { name: 'Mode' })).getByRole('button', { name: to })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('App — converting a list', () => {
  const open = (to = 'Convert', ...names: string[]) => {
    render(<App />);
    mode(to);
    paste(...(names.length ? names : ['a.png', 'b.png', 'c.png']).map((n) => image(n)));
  };

  it('downloads one ZIP and shows each new size', async () => {
    open();
    fireEvent.click(button('Download 3 Images'));
    await waitFor(() => expect(saved).toEqual(['converted-images.zip']));
    expect(await screen.findByText('3 images saved in converted-images.zip.')).toBeInTheDocument();
    expect(rows()[0]).toHaveTextContent('2.0 KB → 1.0 KB');
    expect(convert.mock.calls[0][1]).toMatchObject({ mime: 'image/jpeg', quality: 0.9, background: '#ffffff', limit: null, resize: { enabled: false } });
  });

  it('keeps going when one fails, and says why', async () => {
    convert.mockImplementation(async (file) => { if (file.name === 'b.png') throw new Error('Damaged file.'); return new Blob(['y']); });
    open();
    fireEvent.click(button('Download 3 Images'));
    expect(await screen.findByText(/2 of 3 images saved in converted-images\.zip\. 1 couldn’t be converted/)).toBeInTheDocument();
    expect(rows()[1]).toHaveTextContent('Damaged file.');
    expect(saved).toEqual(['converted-images.zip']);
  });

  it('saves nothing when every file fails', async () => {
    convert.mockRejectedValue(new Error('Damaged file.'));
    open();
    fireEvent.click(button('Download 3 Images'));
    expect(await screen.findByText(/None of the images could be converted/)).toBeInTheDocument();
    expect(saved).toEqual([]);
  });

  it('saves a single result as the image itself', async () => {
    open('Convert', 'a.png', 'b.png');
    fireEvent.click(button('Remove b.png'));
    fireEvent.click(button('Download 1 Image'));
    await waitFor(() => expect(saved).toEqual(['a.jpg']));
  });

  it('shows progress, locks the settings, and cancels at once', async () => {
    let finishFirst: (blob: Blob) => void = () => {};
    convert.mockImplementationOnce(() => new Promise((r) => { finishFirst = r; })).mockImplementation(() => new Promise(() => {}));
    open();
    fireEvent.click(button('Download 3 Images'));
    await act(async () => finishFirst(new Blob(['y'])));
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByText('1 of 3')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Format' })).getByRole('button', { name: 'PNG' })).toBeDisabled();
    const leave = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leave);
    expect(leave.defaultPrevented).toBe(true);

    fireEvent.click(button('Cancel'));
    expect(await screen.findByText('Cancelled. Nothing was downloaded.')).toBeInTheDocument();
    expect(saved).toEqual([]);
    expect(button('Download 3 Images')).toBeEnabled();
  });

  it('passes the size limit and longest side in Reduce', async () => {
    open('Reduce');
    fireEvent.click(within(screen.getByRole('group', { name: 'Limit By' })).getByRole('button', { name: 'File Size' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Resize By' })).getByRole('button', { name: 'Longest Side' }));
    fireEvent.change(screen.getByLabelText('Pixels'), { target: { value: '1600' } });
    fireEvent.click(button('Download 3 Images'));
    await waitFor(() => expect(saved).toEqual(['reduced-images.zip']));
    expect(convert.mock.calls[0][1]).toMatchObject({ limit: { bytes: 500_000, label: '500 KB' }, resize: { enabled: true, by: 'side', side: 1600 } });
  });

  it('returns rows to waiting when a setting changes', async () => {
    open();
    fireEvent.click(button('Download 3 Images'));
    await screen.findByText('3 images saved in converted-images.zip.');
    fireEvent.click(within(screen.getByRole('group', { name: 'Format' })).getByRole('button', { name: 'WebP' }));
    expect(rows()[0]).not.toHaveTextContent('→');
    expect(screen.queryByText(/saved in/)).toBeNull();
  });
});
