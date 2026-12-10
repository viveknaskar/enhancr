import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn() },
  Toaster: () => null,
}));

const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const slider = (name: string) => screen.getByRole('slider', { name });
const preview = () => screen.getByRole('img', { name: 'Preview' });
const flipped = () => button('Flip horizontal').getAttribute('aria-pressed') === 'true';
const rotated = () => screen.queryAllByText(/800 × 1200/).length > 0;

async function loadImage(type = 'image/png') {
  await userEvent.upload(fileInput(), new File(['x'], 'photo.png', { type }));
  await waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());
}

beforeEach(() => {
  // jsdom never loads images: fire onload with a fixed 1200 × 800 size.
  vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    setTimeout(() => this.onload?.(new Event('load')), 0);
  });
  vi.spyOn(Image.prototype, 'width', 'get').mockReturnValue(1200);
  vi.spyOn(Image.prototype, 'height', 'get').mockReturnValue(800);
});

afterEach(() => { vi.restoreAllMocks(); });

describe('App — file picker', () => {
  it('opens from the empty drop zone', async () => {
    render(<App />);
    const open = vi.spyOn(fileInput(), 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByText('Drop your image here'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('stays closed when Compare or the loaded image is clicked', async () => {
    render(<App />);
    await loadImage();
    const open = vi.spyOn(fileInput(), 'click').mockImplementation(() => {});
    fireEvent.click(button(/compare/i));
    fireEvent.click(preview());
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(button('Replace image'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it.each([' ', 'Enter'])('shows the original while "%s" is held on Compare', async (key) => {
    render(<App />);
    await loadImage();
    const compare = button(/compare/i);
    fireEvent.keyDown(compare, { key });
    expect(compare).toHaveTextContent('Original');
    fireEvent.keyUp(compare, { key });
    expect(compare).toHaveTextContent('Compare');
  });
});

describe('App — settings per mode', () => {
  it('resizes to 70% by default in Reduce only', async () => {
    render(<App />);
    await loadImage();
    for (const mode of ['Edit', 'Convert', 'Split']) {
      fireEvent.click(button(mode));
      expect(screen.queryByText(/840 × 560/)).not.toBeInTheDocument();
    }
    fireEvent.click(button('Reduce'));
    expect(screen.getAllByText(/840 × 560/).length).toBeGreaterThan(0);
    fireEvent.click(button('Edit'));
    expect(screen.queryByText(/840 × 560/)).not.toBeInTheDocument();
  });

  it('keeps Auto format in Edit after visiting Convert', async () => {
    render(<App />);
    await loadImage('image/png');
    fireEvent.click(button('Convert'));
    expect(screen.getByText('.jpg')).toBeInTheDocument();
    fireEvent.click(button('Edit'));
    expect(screen.getByText('.png')).toBeInTheDocument();
  });
});

describe('App — undo and redo', () => {
  it('has nothing to undo right after an image loads', async () => {
    render(<App />);
    fireEvent.click(button('Flip horizontal'));
    await loadImage();
    expect(button('Undo')).toBeDisabled();
  });

  it('steps through slider, rotate, and flip one at a time', async () => {
    render(<App />);
    await loadImage();
    fireEvent.change(slider('Brightness'), { target: { value: '150' } });
    fireEvent.click(button('Rotate 90° right'));
    fireEvent.click(button('Flip horizontal'));

    fireEvent.click(button('Undo'));
    expect([rotated(), flipped()]).toEqual([true, false]);
    fireEvent.click(button('Undo'));
    expect([rotated(), flipped()]).toEqual([false, false]);
    expect(slider('Brightness')).toHaveValue('150');
    fireEvent.click(button('Undo'));
    expect(slider('Brightness')).toHaveValue('100');
    expect(button('Undo')).toBeDisabled();

    for (let i = 0; i < 3; i += 1) fireEvent.click(button('Redo'));
    expect(slider('Brightness')).toHaveValue('150');
    expect([rotated(), flipped()]).toEqual([true, true]);
  });

  it('redoes with Ctrl+Shift+Z, which reports an uppercase key', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip horizontal'));
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(flipped()).toBe(false);
    fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(flipped()).toBe(true);
  });

  it('undoes a quality change without touching earlier edits', async () => {
    render(<App />);
    await loadImage('image/jpeg');
    fireEvent.click(button('Flip horizontal'));
    fireEvent.change(slider('Quality'), { target: { value: '40' } });
    fireEvent.click(button('Undo'));
    expect(slider('Quality')).toHaveValue('90');
    expect(flipped()).toBe(true);
  });

  it('undoes a Reduce resize change', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Reduce'));
    fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '50' } });
    expect(screen.getAllByText(/600 × 400/).length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getAllByText(/840 × 560/).length).toBeGreaterThan(0);
  });
});

describe('App — crop', () => {
  beforeEach(() => {
    // jsdom has no pointer capture or layout, and the crop overlay needs both.
    Element.prototype.setPointerCapture = () => {};
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1200);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(800);
  });

  /** Enter crop mode and drag the right edge halfway in, leaving the left half. */
  function selectLeftHalf() {
    fireEvent.click(button('Crop image'));
    const handle = screen.getByTestId('crop-handle-e');
    fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, clientX: 1200 }));
    fireEvent(handle, new MouseEvent('pointermove', { bubbles: true, clientX: 600 }));
    fireEvent(handle, new MouseEvent('pointerup', { bubbles: true }));
    expect(screen.getByText('600 × 800 px')).toBeInTheDocument();
  }

  it('does not bring back an unapplied selection on redo', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip horizontal'));
    selectLeftHalf();
    fireEvent.click(button('Undo'));
    fireEvent.click(button('Redo'));
    fireEvent.click(button('Reduce'));
    expect(screen.getAllByText(/840 × 560/).length).toBeGreaterThan(0);
  });

  it('shows the cropped size after Apply', async () => {
    render(<App />);
    await loadImage();
    selectLeftHalf();
    fireEvent.click(button('Apply'));
    expect(screen.getByText(/→ 600 × 800/)).toBeInTheDocument();
  });

  it('applies the selection when switching modes', async () => {
    render(<App />);
    await loadImage();
    selectLeftHalf();
    fireEvent.click(button('Convert'));
    expect(screen.queryByTestId('crop-handle-e')).not.toBeInTheDocument();
    expect(screen.getByText(/→ 600 × 800/)).toBeInTheDocument();
  });
});

describe('App — keyboard access', () => {
  it('opens the file picker from the Choose File button', async () => {
    render(<App />);
    const open = vi.spyOn(fileInput(), 'click').mockImplementation(() => {});
    button('Choose File').focus();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(1);
  });
});
