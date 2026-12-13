import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import toast from 'react-hot-toast';

vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn(), success: vi.fn() },
  Toaster: () => null,
}));

const fileInput = () => document.querySelector('input[type="file"]') as HTMLInputElement;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const group = (name: string) => screen.getByRole('group', { name });
const slider = (name: string) => screen.getByRole('slider', { name });
const preview = () => screen.getByRole('img', { name: 'Preview' });
const flipped = () => button('Flip Horizontal').getAttribute('aria-pressed') === 'true';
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
    fireEvent.click(screen.getByText('Drop or paste images'));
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
      fireEvent.click(within(group('Mode')).getByRole('button', { name: mode }));
      expect(screen.queryByText(/840 × 560/)).not.toBeInTheDocument();
    }
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Reduce' }));
    expect(screen.getAllByText(/840 × 560/).length).toBeGreaterThan(0);
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Edit' }));
    expect(screen.queryByText(/840 × 560/)).not.toBeInTheDocument();
  });

  it('keeps Auto format in Edit after visiting Convert', async () => {
    render(<App />);
    await loadImage('image/png');
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Convert' }));
    expect(screen.getByText('.jpg')).toBeInTheDocument();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Edit' }));
    expect(screen.getByText('.png')).toBeInTheDocument();
  });
});

describe('App — undo and redo', () => {
  it('has nothing to undo right after an image loads', async () => {
    render(<App />);
    fireEvent.click(button('Flip Horizontal'));
    await loadImage();
    expect(button('Undo')).toBeDisabled();
  });

  it('steps through slider, rotate, and flip one at a time', async () => {
    render(<App />);
    await loadImage();
    fireEvent.change(slider('Brightness'), { target: { value: '150' } });
    fireEvent.click(button('Rotate Right'));
    fireEvent.click(button('Flip Horizontal'));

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
    fireEvent.click(button('Flip Horizontal'));
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(flipped()).toBe(false);
    fireEvent.keyDown(window, { key: 'Z', ctrlKey: true, shiftKey: true });
    expect(flipped()).toBe(true);
  });

  it('undoes a quality change without touching earlier edits', async () => {
    render(<App />);
    await loadImage('image/jpeg');
    fireEvent.click(button('Flip Horizontal'));
    fireEvent.change(slider('Quality'), { target: { value: '40' } });
    fireEvent.click(button('Undo'));
    expect(slider('Quality')).toHaveValue('90');
    expect(flipped()).toBe(true);
  });

  it('undoes a Reduce resize change', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Reduce' }));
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
    fireEvent.click(button('Crop…'));
    const handle = screen.getByTestId('crop-handle-e');
    fireEvent(handle, new MouseEvent('pointerdown', { bubbles: true, clientX: 1200 }));
    fireEvent(handle, new MouseEvent('pointermove', { bubbles: true, clientX: 600 }));
    fireEvent(handle, new MouseEvent('pointerup', { bubbles: true }));
    expect(screen.getByText('600 × 800 px')).toBeInTheDocument();
  }

  it('does not bring back an unapplied selection on redo', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    selectLeftHalf();
    fireEvent.click(button('Undo'));
    fireEvent.click(button('Redo'));
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Reduce' }));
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
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Convert' }));
    expect(screen.queryByTestId('crop-handle-e')).not.toBeInTheDocument();
    expect(screen.getByText(/→ 600 × 800/)).toBeInTheDocument();
  });
});

describe('App — keyboard access', () => {
  it('opens the file picker from the Choose Files button', async () => {
    render(<App />);
    const open = vi.spyOn(fileInput(), 'click').mockImplementation(() => {});
    button('Choose Files').focus();
    await userEvent.keyboard('{Enter}');
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe('App — files', () => {
  it('says which formats it opens when an unsupported file is dropped', async () => {
    render(<App />);
    const zone = screen.getByText('Drop or paste images').closest('div')!;
    fireEvent.drop(zone, { dataTransfer: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } });
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/PNG, JPG, WebP, GIF, AVIF, and HEIC/));
  });

  it('can open the same file again after replacing it', async () => {
    render(<App />);
    await loadImage();
    expect(fileInput().value).toBe('');
  });
});

describe('App — controls', () => {
  it('marks the current mode and format as selected', async () => {
    render(<App />);
    expect(within(screen.getByRole('group', { name: 'Mode' })).getByRole('button', { name: 'Edit' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(screen.getByRole('group', { name: 'Format' })).getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('names the primary action after what it saves', async () => {
    render(<App />);
    await loadImage('image/png');
    expect(button('Download PNG')).toBeEnabled();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Split' }));
    expect(button('Download 4 Pieces')).toBeEnabled();
  });

  it('labels the file name field', () => {
    render(<App />);
    expect(screen.getByRole('textbox', { name: 'File Name' })).toBeInTheDocument();
  });

  it('leaves undo to the text field while typing a file name', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'File Name' }), { key: 'z', ctrlKey: true });
    expect(flipped()).toBe(true);
  });
});

describe('App — new controls', () => {
  const field = (name: string) => screen.getByLabelText(name, { selector: 'input,select' }) as HTMLInputElement;
  const turnOnResize = () => fireEvent.click(screen.getByRole('switch', { name: 'Resize' }));

  it('offers AVIF in every browser', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Convert' }));
    fireEvent.click(within(group('Format')).getByRole('button', { name: 'AVIF' }));
    expect(button('Download AVIF')).toBeInTheDocument();
  });

  it('scales by a quick percentage', async () => {
    render(<App />);
    await loadImage();
    turnOnResize();
    fireEvent.click(within(group('Scale')).getByRole('button', { name: '50%' }));
    expect(field('Width')).toHaveValue(50);
    expect(field('Unit')).toHaveValue('%');
    expect(screen.getByText(/→ 600 × 400/)).toBeInTheDocument();
  });

  it('applies a size preset that fills the size, and warns about enlarging', async () => {
    render(<App />);
    await loadImage();
    turnOnResize();
    fireEvent.change(field('Size Preset'), { target: { value: '1920x1080' } });
    expect([field('Width').value, field('Height').value]).toEqual(['1920', '1080']);
    expect(within(group('Resize Mode')).getByRole('button', { name: 'Fill' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/larger than the original/i)).toBeInTheDocument();
  });

  it('adjusts temperature and tones, with undo', async () => {
    render(<App />);
    await loadImage();
    for (const name of ['Temperature', 'Shadows', 'Highlights']) {
      expect(slider(name)).toHaveAttribute('min', '-100');
      expect(slider(name)).toHaveValue('0');
    }
    fireEvent.change(slider('Temperature'), { target: { value: '30' } });
    fireEvent.click(button('Undo'));
    expect(slider('Temperature')).toHaveValue('0');
  });

  it('straightens, with undo', async () => {
    render(<App />);
    await loadImage();
    fireEvent.change(slider('Straighten'), { target: { value: '5' } });
    expect(slider('Straighten')).toHaveValue('5');
    fireEvent.click(button('Undo'));
    expect(slider('Straighten')).toHaveValue('0');
  });
});

describe('App — target file size', () => {
  const openReduce = async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Reduce' }));
  };

  it('swaps the Quality slider for a size to stay under', async () => {
    await openReduce();
    expect(slider('Quality')).toBeInTheDocument();
    fireEvent.click(within(group('Limit By')).getByRole('button', { name: 'File Size' }));
    expect(screen.queryByRole('slider', { name: 'Quality' })).toBeNull();
    expect(screen.getByLabelText('Keep Under')).toHaveValue(500);
    expect(screen.getByLabelText('Size Unit')).toHaveValue('KB');
    expect(screen.getByText(/finding the best quality/i)).toBeInTheDocument();
  });

  it('goes back to the last size when the field is left empty', async () => {
    await openReduce();
    fireEvent.click(within(group('Limit By')).getByRole('button', { name: 'File Size' }));
    const size = screen.getByLabelText('Keep Under');
    fireEvent.change(size, { target: { value: '200' } });
    fireEvent.change(size, { target: { value: '' } });
    expect(size).toHaveValue(null);
    fireEvent.blur(size);
    expect(size).toHaveValue(200);
  });

  it('explains that PNG has no quality to lower', async () => {
    await openReduce();
    fireEvent.click(within(group('Format')).getByRole('button', { name: 'PNG' }));
    expect(screen.queryByRole('group', { name: 'Limit By' })).toBeNull();
    expect(screen.getByText(/PNG keeps every pixel/i)).toBeInTheDocument();
  });

  it('is offered only in Reduce', async () => {
    await openReduce();
    fireEvent.click(within(group('Mode')).getByRole('button', { name: 'Convert' }));
    expect(screen.queryByRole('group', { name: 'Limit By' })).toBeNull();
    expect(slider('Quality')).toBeInTheDocument();
  });
});

describe('App — paste and copy', () => {
  const paste = (target: Element | Window, files: File[]) => fireEvent.paste(target, { clipboardData: { files } });
  const photo = () => new File(['x'], 'shot.png', { type: 'image/png' });

  function stubClipboard() {
    const write = vi.fn(async () => {});
    vi.stubGlobal('ClipboardItem', class {});
    Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true });
    return write;
  }
  afterEach(() => { vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, 'clipboard'); });

  it('opens a pasted image', async () => {
    render(<App />);
    paste(document.body, [photo()]);
    await waitFor(() => expect(screen.getByText(/1200 × 800/)).toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: 'File Name' })).toHaveValue('shot');
  });

  it('leaves pasting in a text field alone', () => {
    stubClipboard();
    render(<App />);
    paste(screen.getByRole('textbox', { name: 'File Name' }), [photo()]);
    expect(screen.getByText('Drop or paste images')).toBeInTheDocument();
    expect(button('Copy Image')).toBeDisabled();
  });

  it('copies from the button and with Ctrl+C', async () => {
    const write = stubClipboard();
    render(<App />);
    await loadImage();
    fireEvent.click(button('Copy Image'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Copied as PNG.'));
    fireEvent.keyDown(document.body, { key: 'c', ctrlKey: true });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2));
  });

  it('leaves Ctrl+C to a text field', async () => {
    const write = stubClipboard();
    render(<App />);
    await loadImage();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'File Name' }), { key: 'c', ctrlKey: true });
    expect(write).not.toHaveBeenCalled();
  });

  it('is offered only in Edit', async () => {
    stubClipboard();
    render(<App />);
    await loadImage();
    for (const mode of ['Convert', 'Reduce', 'Split']) {
      fireEvent.click(within(group('Mode')).getByRole('button', { name: mode }));
      expect(screen.queryByRole('button', { name: 'Copy Image' })).toBeNull();
    }
  });
});

describe('App — honest about files', () => {
  it('names Safari when the browser cannot open a TIFF', async () => {
    vi.spyOn(Image.prototype, 'src', 'set').mockImplementation(function (this: HTMLImageElement) {
      setTimeout(() => this.onerror?.(new Event('error')), 0);
    });
    render(<App />);
    await userEvent.upload(fileInput(), new File(['x'], 'scan.tiff', { type: 'image/tiff' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/can’t open TIFF.*Safari/)));
  });

  it('does not promise TIFF before a file is chosen', () => {
    render(<App />);
    expect(screen.queryByText(/TIFF/)).toBeNull();
  });

  it('says downloads leave out location and camera details', () => {
    render(<App />);
    expect(screen.getByText(/location and camera details/i)).toBeInTheDocument();
  });
});

describe('App — intro', () => {
  const intro = () => screen.queryByRole('heading', { name: 'Edit, convert, and shrink images in your browser' });

  it('says what Enhancr does until an image is open', async () => {
    render(<App />);
    expect(intro()).toBeInTheDocument();
    expect(screen.getAllByText(/never leave your device/i)).toHaveLength(1);
    await loadImage();
    expect(intro()).toBeNull();
  });
});

describe('App — remembers settings', () => {
  const choose = (groupName: string, name: string) => fireEvent.click(within(group(groupName)).getByRole('button', { name }));

  it('brings back the format and size limit on the next visit', () => {
    const { unmount } = render(<App />);
    choose('Mode', 'Reduce');
    choose('Format', 'WebP');
    choose('Limit By', 'File Size');
    fireEvent.change(screen.getByLabelText('Keep Under'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Size Unit'), { target: { value: 'MB' } });
    unmount();

    render(<App />);
    choose('Mode', 'Reduce');
    expect(within(group('Format')).getByRole('button', { name: 'WebP' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Keep Under')).toHaveValue(2);
    expect(screen.getByLabelText('Size Unit')).toHaveValue('MB');
  });
});

describe('App — unsaved edits', () => {
  const closeTab = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const other = () => new File(['y'], 'other.png', { type: 'image/png' });
  const paste = (file: File) => fireEvent.paste(document.body, { clipboardData: { files: [file] } });
  const fileName = () => screen.getByRole('textbox', { name: 'File Name' });

  it('warns before the tab closes only while there are edits to lose', async () => {
    render(<App />);
    await loadImage();
    expect(closeTab()).toBe(false);
    fireEvent.click(button('Flip Horizontal'));
    expect(closeTab()).toBe(true);
    fireEvent.click(button('Undo'));
    expect(closeTab()).toBe(false);
  });

  it('replaces an unedited image without asking', async () => {
    render(<App />);
    await loadImage();
    paste(other());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fileName()).toHaveValue('other');
  });

  it('asks before replacing an edited image, and keeps it on Cancel', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    paste(other());
    const dialog = screen.getByRole('dialog', { name: 'Replace this image?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fileName()).toHaveValue('photo');
    expect(flipped()).toBe(true);
  });

  it('replaces the edited image once confirmed', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    paste(other());
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Replace Image' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(fileName()).toHaveValue('other');
    expect(flipped()).toBe(false);
  });

  it('turns away an unsupported file without asking', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    paste(new File(['p'], 'a.pdf', { type: 'application/pdf' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(toast.error).toHaveBeenCalled();
  });

  it('leaves the edits alone while it asks', async () => {
    render(<App />);
    await loadImage();
    fireEvent.click(button('Flip Horizontal'));
    paste(other());
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });
    expect(flipped()).toBe(true);
  });
});
