import { useState, useCallback } from 'react';

/** Straightening beyond this is better done with a quarter turn. */
const MAX_STRAIGHTEN = 45;

export function useTransform() {
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  // Degrees clockwise, applied to the source before flips, so a flip mirrors the straightened image.
  const [straighten, setStraighten] = useState(0);

  const rotateLeft = useCallback(() => setRotation((r) => (r - 90 + 360) % 360), []);
  const rotateRight = useCallback(() => setRotation((r) => (r + 90) % 360), []);
  const toggleFlipH = useCallback(() => setFlipH((v) => !v), []);
  const toggleFlipV = useCallback(() => setFlipV((v) => !v), []);

  // A mirrored image turns the other way on screen.
  const mirrored = flipH !== flipV;
  const shownStraighten = mirrored ? -straighten : straighten;
  const setShownStraighten = useCallback((degrees: number) => {
    const clamped = Math.max(-MAX_STRAIGHTEN, Math.min(MAX_STRAIGHTEN, degrees));
    setStraighten(mirrored ? -clamped : clamped);
  }, [mirrored]);

  const reset = useCallback(() => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setStraighten(0);
  }, []);

  const restoreTransform = useCallback((rotation: number, flipH: boolean, flipV: boolean, straighten = 0) => {
    setRotation(rotation);
    setFlipH(flipH);
    setFlipV(flipV);
    setStraighten(straighten);
  }, []);

  return {
    rotation, flipH, flipV, straighten, shownStraighten,
    rotateLeft, rotateRight, toggleFlipH, toggleFlipV, setShownStraighten, reset, restoreTransform,
  };
}
