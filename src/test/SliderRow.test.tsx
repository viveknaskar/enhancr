import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SliderRow } from '../components/SliderRow';

describe('SliderRow', () => {
  it('renders the label and value badge', () => {
    render(<SliderRow label="Brightness" value={100} displayValue="100%" min={0} max={200} onChange={() => {}} />);
    expect(screen.getByText('Brightness')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
  });

  it('renders the range input with correct attributes', () => {
    render(<SliderRow label="Blur" value={5} displayValue="5px" min={0} max={10} step={0.1} onChange={() => {}} />);
    const input = screen.getByRole('slider', { name: 'Blur' });
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '10');
    expect(input).toHaveAttribute('step', '0.1');
    expect(input).toHaveValue('5');
  });

  it('calls onChange when the slider value changes', () => {
    const onChange = vi.fn();
    render(<SliderRow label="Contrast" value={100} displayValue="100%" min={0} max={200} onChange={onChange} />);
    const input = screen.getByRole('slider', { name: 'Contrast' });
    fireEvent.change(input, { target: { value: '120' } });
    expect(onChange).toHaveBeenCalledWith(120);
  });

  it('reset button is not present without a defaultValue prop', () => {
    render(<SliderRow label="Sepia" value={50} displayValue="50%" min={0} max={100} onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: /reset sepia/i })).not.toBeInTheDocument();
  });

  it('reset button is hidden when value equals defaultValue', () => {
    render(<SliderRow label="Brightness" value={100} displayValue="100%" min={0} max={200} defaultValue={100} onChange={() => {}} />);
    const btn = screen.getByRole('button', { name: /reset brightness/i });
    expect(btn).toHaveClass('invisible');
  });

  it('reset button is always visible, without hover, when value differs from defaultValue', () => {
    render(<SliderRow label="Brightness" value={150} displayValue="150%" min={0} max={200} defaultValue={100} onChange={() => {}} />);
    const btn = screen.getByRole('button', { name: /reset brightness/i });
    expect(btn).not.toHaveClass('invisible');
    expect(btn).not.toHaveClass('opacity-0');
  });

  it('clicking the reset button calls onChange with the defaultValue', async () => {
    const onChange = vi.fn();
    render(<SliderRow label="Brightness" value={150} displayValue="150%" min={0} max={200} defaultValue={100} onChange={onChange} />);
    const btn = screen.getByRole('button', { name: /reset brightness/i });
    await userEvent.click(btn);
    expect(onChange).toHaveBeenCalledWith(100);
  });

  describe('onEditStart', () => {
    function setup() {
      const onEditStart = vi.fn();
      function Harness() {
        const [value, setValue] = useState(100);
        return <SliderRow label="Contrast" value={value} displayValue="" min={0} max={200} defaultValue={100} onChange={setValue} onEditStart={onEditStart} />;
      }
      render(<Harness />);
      const input = screen.getByRole('slider', { name: 'Contrast' });
      const set = (value: string) => fireEvent.change(input, { target: { value } });
      return { onEditStart, input, set };
    }

    it('fires once for a whole drag', () => {
      const { onEditStart, input, set } = setup();
      fireEvent.pointerDown(input);
      set('110'); set('120');
      fireEvent.pointerUp(input);
      expect(onEditStart).toHaveBeenCalledTimes(1);
    });

    it('does not fire when a press changes nothing', () => {
      const { onEditStart, input } = setup();
      fireEvent.pointerDown(input);
      fireEvent.pointerUp(input);
      expect(onEditStart).not.toHaveBeenCalled();
    });

    it('fires once per key press, however long the key is held', () => {
      const { onEditStart, input, set } = setup();
      fireEvent.keyDown(input, { key: 'ArrowRight' }); set('101');
      fireEvent.keyDown(input, { key: 'ArrowRight', repeat: true }); set('102');
      fireEvent.keyUp(input, { key: 'ArrowRight' });
      expect(onEditStart).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(input, { key: 'ArrowRight' }); set('103');
      expect(onEditStart).toHaveBeenCalledTimes(2);
    });

    it('moves focus to the slider after a reset, since the button disappears', () => {
      const { input, set } = setup();
      set('150');
      fireEvent.click(screen.getByRole('button', { name: /reset contrast/i }));
      expect(input).toHaveFocus();
    });

    it('fires for the per-slider reset', async () => {
      const { onEditStart, set } = setup();
      set('150');
      onEditStart.mockClear();
      fireEvent.click(screen.getByRole('button', { name: /reset contrast/i }));
      expect(onEditStart).toHaveBeenCalledTimes(1);
    });
  });

  it('fills the track from the default value to the current value', () => {
    render(<SliderRow label="Brightness" value={150} displayValue="150%" min={0} max={200} defaultValue={100} onChange={() => {}} />);
    const fill = screen.getByTestId('slider-fill');
    expect(fill.style.left).toBe('50%');
    expect(fill.style.width).toBe('25%');
  });

  it('fills leftward when the value is below the default', () => {
    render(<SliderRow label="Brightness" value={50} displayValue="50%" min={0} max={200} defaultValue={100} onChange={() => {}} />);
    const fill = screen.getByTestId('slider-fill');
    expect(fill.style.left).toBe('25%');
    expect(fill.style.width).toBe('25%');
  });
});
