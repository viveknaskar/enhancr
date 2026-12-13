import { useCallback, useRef, useState } from 'react';
import type { HiddenArea, HideStyle } from '../types';
import { AreaHandle, Point, dragArea, drawArea } from '../lib/areaDrag';
import { Orientation, cropFromView, cropToView } from '../lib/cropOrientation';
import { useHistory } from './useHistory';

interface Drag {
  handle: AreaHandle | 'draw';
  from: Point;
  index: number;
  /** The areas before the drag. */
  before: HiddenArea[];
}

const NONE: HiddenArea[] = [];

/** Where Add Box puts a new box, as shown. */
const ADDED = { x: 0.35, y: 0.4, w: 0.3, h: 0.2 };

/**
 * Areas of the photo to hide, and the tool for placing them. Areas are kept as
 * fractions of the original photo, so they stay over what they hide when it is
 * turned. Positions passed in are fractions of the photo as shown.
 */
export function useHideAreas() {
  const [active, setActive] = useState(false);
  const [areas, setAreasState] = useState<HiddenArea[]>(NONE);
  /** The areas when the tool was opened, for Cancel. */
  const [before, setBefore] = useState<HiddenArea[]>(NONE);
  const [selected, setSelected] = useState<number | null>(null);
  const [style, setStyleState] = useState<HideStyle>('cover');
  const steps = useHistory<HiddenArea[]>();
  const { push, undo: undoStep, redo: redoStep, clear: clearSteps } = steps;

  // Handlers can run several times before the next render, so they read these.
  const areasRef = useRef<HiddenArea[]>(NONE);
  const drag = useRef<Drag | null>(null);

  const setAreas = useCallback((next: HiddenArea[]) => {
    areasRef.current = next;
    setAreasState(next);
  }, []);

  /** Make a change that Undo can take back. */
  const change = useCallback((next: HiddenArea[]) => {
    push(areasRef.current);
    setAreas(next);
  }, [push, setAreas]);

  const close = useCallback((next: HiddenArea[]) => {
    drag.current = null;
    setAreas(next);
    setBefore(next);
    setSelected(null);
    setActive(false);
    clearSteps();
  }, [clearSteps, setAreas]);

  const enter = useCallback(() => {
    setBefore(areasRef.current);
    setSelected(null);
    setActive(true);
  }, []);
  const apply = useCallback(() => close(areasRef.current), [close]);
  const cancel = useCallback(() => close(before), [before, close]);
  const restore = close;
  /** For a new photo, or Reset Edits. */
  const reset = useCallback(() => { close(NONE); setStyleState('cover'); }, [close]);

  const undo = useCallback(() => {
    const previous = undoStep(areasRef.current);
    if (previous) { setAreas(previous); setSelected(null); }
  }, [setAreas, undoStep]);
  const redo = useCallback(() => {
    const next = redoStep(areasRef.current);
    if (next) { setAreas(next); setSelected(null); }
  }, [redoStep, setAreas]);

  const select = useCallback((index: number | null) => {
    setSelected(index);
    const area = index === null ? undefined : areasRef.current[index];
    if (area) setStyleState(area.style);
  }, []);

  const setStyle = useCallback((next: HideStyle) => {
    setStyleState(next);
    if (selected === null || areasRef.current[selected]?.style === next) return;
    change(areasRef.current.map((area, i) => (i === selected ? { ...area, style: next } : area)));
  }, [change, selected]);

  const add = useCallback((orientation: Orientation) => {
    change([...areasRef.current, { ...cropFromView(ADDED, orientation), style }]);
    setSelected(areasRef.current.length - 1);
  }, [change, style]);

  const remove = useCallback((index: number | null) => {
    if (index === null) return;
    change(areasRef.current.filter((_, i) => i !== index));
    setSelected(null);
  }, [change]);

  const reshape = useCallback((list: HiddenArea[], index: number, handle: AreaHandle, dx: number, dy: number, orientation: Orientation) =>
    list.map((area, i) => (i === index
      ? { ...cropFromView(dragArea(handle, cropToView(area, orientation), dx, dy), orientation), style: area.style }
      : area)), []);

  const nudge = useCallback((index: number, handle: AreaHandle, dx: number, dy: number, orientation: Orientation) => {
    change(reshape(areasRef.current, index, handle, dx, dy, orientation));
  }, [change, reshape]);

  /** Start a new area, or drag the one at `index`. */
  const startDrag = useCallback((handle: Drag['handle'], from: Point, index = areasRef.current.length) => {
    drag.current = { handle, from, index, before: areasRef.current };
    select(handle === 'draw' ? null : index);
  }, [select]);

  const moveDrag = useCallback((to: Point, orientation: Orientation) => {
    const current = drag.current;
    if (!current) return;
    const { handle, from, index, before: start } = current;
    if (handle === 'draw') {
      setAreas([...start, { ...cropFromView(drawArea(from, to), orientation), style }]);
      setSelected(index);
    } else {
      setAreas(reshape(start, index, handle, to.x - from.x, to.y - from.y, orientation));
    }
  }, [reshape, setAreas, style]);

  const endDrag = useCallback(() => {
    const current = drag.current;
    drag.current = null;
    if (current && areasRef.current !== current.before) push(current.before);
  }, [push]);

  return {
    active, areas, before, selected, style,
    /** Whether anything differs from when the tool was opened. */
    changed: active && areas !== before,
    canUndo: active && steps.canUndo,
    canRedo: active && steps.canRedo,
    enter, apply, cancel, restore, reset, undo, redo,
    select, setStyle, add, remove, nudge, startDrag, moveDrag, endDrag,
  };
}
