import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() }, Toaster: () => null }));

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const group = (name: string) => screen.getByRole('group', { name });
const choose = (name: string, option: string) => fireEvent.click(within(group(name)).getByRole('button', { name: option }));
const boxes = () => screen.queryAllByRole('button', { name: /^(Cover|Pixelate|Blur) box \d+$/ });
const names = () => boxes().map((b) => b.getAttribute('aria-label'));
/** Where the outline around a box is drawn. */
const place = (box: HTMLElement) => ['left', 'top', 'width', 'height'].map((k) => Math.round(parseFloat((box.parentElement as HTMLElement).style.getPropertyValue(k))));
const photo = () => screen.getByTestId('hide-overlay');

/** Drag across the photo, which the tests show at 1200 × 800. */
const drag = (from: [number, number], to: [number, number], target: HTMLElement = photo()) => {
  fireEvent.pointerDown(target, { clientX: from[0], clientY: from[1], pointerId: 1, button: 0 });
  fireEvent.pointerMove(target, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(target, { pointerId: 1 });
};
const start = async () => {
  render(<App />);
  await userEvent.upload(document.querySelector('input[type="file"]') as HTMLInputElement, new File(['x'], 'photo.png', { type: 'image/png' }));
  await waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());
  fireEvent.click(button('Hide Area…'));
};

beforeEach(() => {
  vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
    setTimeout(() => this.onload?.(new Event('load')), 0);
  });
  vi.spyOn(Image.prototype, 'width', 'get').mockReturnValue(1200);
  vi.spyOn(Image.prototype, 'height', 'get').mockReturnValue(800);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1200);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(800);
});
afterEach(() => { vi.restoreAllMocks(); });

describe('App — Hide Area', () => {
  it('needs an image', () => {
    render(<App />);
    expect(button('Hide Area…')).toBeDisabled();
  });

  it('draws a box where the photo is dragged, and starts with Cover', async () => {
    await start();
    drag([120, 80], [360, 240]);
    expect(names()).toEqual(['Cover box 1']);
    expect(place(boxes()[0])).toEqual([120, 80, 240, 160]);
    expect(boxes()[0]).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores a tap, which only clears the selection', async () => {
    await start();
    drag([120, 80], [360, 240]);
    drag([700, 500], [701, 501]);
    expect(boxes()).toHaveLength(1);
    expect(boxes()[0]).toHaveAttribute('aria-pressed', 'false');
    expect(button('Remove Box')).toBeDisabled();
  });

  it('restyles the selected box, and uses that style for the next', async () => {
    await start();
    drag([120, 80], [360, 240]);
    expect(screen.getByText(/best for text/i)).toBeInTheDocument();
    choose('Style', 'Pixelate');
    expect(screen.getByText(/text can sometimes be worked out/i)).toBeInTheDocument();
    drag([600, 400], [700, 500]);
    expect(names()).toEqual(['Pixelate box 1', 'Pixelate box 2']);
    choose('Style', 'Blur');
    expect(names()).toEqual(['Pixelate box 1', 'Blur box 2']);
  });

  it('moves and resizes a box by dragging', async () => {
    await start();
    drag([120, 80], [360, 240]);
    drag([200, 100], [260, 140], boxes()[0]);
    expect(place(boxes()[0])).toEqual([180, 120, 240, 160]);
    drag([420, 280], [480, 320], screen.getByTestId('hide-handle-se'));
    expect(place(boxes()[0])).toEqual([180, 120, 300, 200]);
  });

  it('works from the keyboard', async () => {
    await start();
    fireEvent.click(button('Add Box'));
    const [box] = boxes();
    expect(box).toHaveFocus();
    const [left, , width] = place(box);
    fireEvent.keyDown(box, { key: 'ArrowRight' });
    expect(place(boxes()[0])[0]).toBe(left + 12);
    fireEvent.keyDown(box, { key: 'ArrowRight', shiftKey: true });
    expect(place(boxes()[0])[2]).toBe(width + 12);
    fireEvent.keyDown(box, { key: 'Delete' });
    expect(boxes()).toHaveLength(0);
  });

  it('keeps the boxes on Done as one undo step', async () => {
    await start();
    drag([120, 80], [360, 240]);
    drag([600, 400], [700, 500]);
    fireEvent.click(button('Done'));
    expect(screen.queryByTestId('hide-overlay')).toBeNull();
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(2);
    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Undo'));
    expect(button('Undo')).toBeDisabled();
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(0);
    fireEvent.click(button('Cancel'));
    fireEvent.click(button('Redo'));
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(2);
  });

  it('puts everything back on Cancel, and adds no undo step when nothing changed', async () => {
    await start();
    fireEvent.click(button('Done'));
    expect(button('Undo')).toBeDisabled();
    fireEvent.click(button('Hide Area…'));
    drag([120, 80], [360, 240]);
    fireEvent.click(button('Cancel'));
    expect(button('Undo')).toBeDisabled();
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(0);
  });

  it('undoes one box at a time while placing them', async () => {
    await start();
    drag([120, 80], [360, 240]);
    drag([600, 400], [700, 500]);
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(boxes()).toHaveLength(1);
    fireEvent.click(button('Undo'));
    expect(boxes()).toHaveLength(0);
    fireEvent.click(button('Redo'));
    expect(boxes()).toHaveLength(1);
  });

  it('keeps each box over what it hides when the photo is turned', async () => {
    await start();
    drag([0, 0], [300, 200]); // Top left quarter of each side
    fireEvent.click(button('Done'));
    fireEvent.click(button('Flip Horizontal'));
    fireEvent.click(button('Hide Area…'));
    expect(place(boxes()[0])).toEqual([900, 0, 300, 200]);
  });

  it('keeps the boxes when leaving for another mode, and drops them for a new image', async () => {
    await start();
    drag([120, 80], [360, 240]);
    choose('Mode', 'Convert');
    expect(screen.queryByTestId('hide-overlay')).toBeNull();
    choose('Mode', 'Edit');
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(1);
    fireEvent.click(button('Done'));
    fireEvent.click(button('Reset Edits'));
    fireEvent.click(button('Hide Area…'));
    expect(boxes()).toHaveLength(0);
  });

  it('asks before replacing a photo with boxes still being placed', async () => {
    await start();
    drag([120, 80], [360, 240]);
    fireEvent.paste(document.body, { clipboardData: { files: [new File(['x'], 'b.png', { type: 'image/png' })] } });
    expect(await screen.findByText('Replace this image?')).toBeInTheDocument();
  });
});
