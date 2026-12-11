import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTransform } from '../hooks/useTransform';

describe('useTransform', () => {
  it('initialises with no rotation or flips', () => {
    const { result } = renderHook(() => useTransform());
    expect(result.current.rotation).toBe(0);
    expect(result.current.flipH).toBe(false);
    expect(result.current.flipV).toBe(false);
  });

  it('rotates right in 90° increments and wraps at 360', () => {
    const { result } = renderHook(() => useTransform());
    act(() => result.current.rotateRight());
    expect(result.current.rotation).toBe(90);
    act(() => result.current.rotateRight());
    expect(result.current.rotation).toBe(180);
    act(() => result.current.rotateRight());
    expect(result.current.rotation).toBe(270);
    act(() => result.current.rotateRight());
    expect(result.current.rotation).toBe(0);
  });

  it('rotates left in 90° increments and wraps below 0', () => {
    const { result } = renderHook(() => useTransform());
    act(() => result.current.rotateLeft());
    expect(result.current.rotation).toBe(270);
    act(() => result.current.rotateLeft());
    expect(result.current.rotation).toBe(180);
  });

  it('toggles flipH on and off', () => {
    const { result } = renderHook(() => useTransform());
    act(() => result.current.toggleFlipH());
    expect(result.current.flipH).toBe(true);
    act(() => result.current.toggleFlipH());
    expect(result.current.flipH).toBe(false);
  });

  it('toggles flipV independently of flipH', () => {
    const { result } = renderHook(() => useTransform());
    act(() => result.current.toggleFlipH());
    act(() => result.current.toggleFlipV());
    expect(result.current.flipH).toBe(true);
    expect(result.current.flipV).toBe(true);
  });

  it('resets rotation and flips to defaults', () => {
    const { result } = renderHook(() => useTransform());
    act(() => {
      result.current.rotateRight();
      result.current.toggleFlipH();
    });
    act(() => result.current.reset());
    expect(result.current.rotation).toBe(0);
    expect(result.current.flipH).toBe(false);
  });

  describe('straighten', () => {
    it('turns by the angle shown, up to 45° either way', () => {
      const { result } = renderHook(() => useTransform());
      act(() => result.current.setShownStraighten(10));
      expect(result.current.straighten).toBe(10);
      expect(result.current.shownStraighten).toBe(10);
      act(() => result.current.setShownStraighten(60));
      expect(result.current.straighten).toBe(45);
    });

    it('turns the source the other way when the image is mirrored', () => {
      const { result } = renderHook(() => useTransform());
      act(() => result.current.toggleFlipH());
      act(() => result.current.setShownStraighten(10));
      expect(result.current.straighten).toBe(-10);
      expect(result.current.shownStraighten).toBe(10);
    });

    it('mirrors a straightened image along with it', () => {
      const { result } = renderHook(() => useTransform());
      act(() => result.current.setShownStraighten(10));
      act(() => result.current.toggleFlipV());
      expect(result.current.straighten).toBe(10);
      expect(result.current.shownStraighten).toBe(-10);
    });

    it('is cleared by reset and brought back by restore', () => {
      const { result } = renderHook(() => useTransform());
      act(() => result.current.setShownStraighten(10));
      act(() => result.current.reset());
      expect(result.current.straighten).toBe(0);
      act(() => result.current.restoreTransform(90, false, false, -7.5));
      expect(result.current.straighten).toBe(-7.5);
      expect(result.current.rotation).toBe(90);
    });
  });
});
