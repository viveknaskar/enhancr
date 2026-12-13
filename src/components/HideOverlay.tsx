import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { useHideAreas } from '../hooks/useHideAreas';
import { useImageBounds } from '../hooks/useImageBounds';
import type { AreaHandle } from '../lib/areaDrag';
import { Orientation, cropToView } from '../lib/cropOrientation';
import { HIDE_STYLE_LABELS } from '../lib/hideStyles';

interface Props {
  tool: ReturnType<typeof useHideAreas>;
  orientation: Orientation;
  /** The photo's size as shown, after any quarter turn. */
  viewWidth: number;
  viewHeight: number;
}

/** Movement in screen pixels before a press counts as a drag. */
const TAP_SLOP = 6;

/** How far an arrow key moves a box, as a fraction of the photo. */
const NUDGE = 0.01;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-NUDGE, 0], ArrowRight: [NUDGE, 0], ArrowUp: [0, -NUDGE], ArrowDown: [0, NUDGE],
};

/** How far a handle reaches into its box, in screen pixels. */
const HANDLE_REACH = 8;

const HANDLES: { handle: AreaHandle; align: string; cursor: string }[] = [
  { handle: 'nw', align: 'items-end justify-end', cursor: 'nwse-resize' },
  { handle: 'ne', align: 'items-end justify-start', cursor: 'nesw-resize' },
  { handle: 'sw', align: 'items-start justify-end', cursor: 'nesw-resize' },
  { handle: 'se', align: 'items-start justify-start', cursor: 'nwse-resize' },
];

/** A handle sits mostly outside its corner, and leaves the middle half of a small box free for moving it. */
function handlePlace(handle: AreaHandle, width: number, height: number) {
  const x = width - Math.min(HANDLE_REACH, width / 4);
  const y = height - Math.min(HANDLE_REACH, height / 4);
  return {
    ...(handle === 'nw' || handle === 'sw' ? { right: x } : { left: x }),
    ...(handle === 'nw' || handle === 'ne' ? { bottom: y } : { top: y }),
  };
}

/** Boxes over the photo that can be drawn, moved, and resized. The photo beneath shows their effect. */
export function HideOverlay({ tool, orientation, viewWidth, viewHeight }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const bounds = useImageBounds(containerRef, viewWidth, viewHeight);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const { areas, selected } = tool;

  // A new box takes focus, so the arrow keys work on it straight away.
  const count = areas.length;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count > lastCount.current && !press.current) selectedRef.current?.focus({ preventScroll: true });
    lastCount.current = count;
  }, [count]);

  const toPhoto = (e: PointerEvent) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left - bounds.x) / bounds.w, y: (e.clientY - rect.top - bounds.y) / bounds.h };
  };

  const start = (e: PointerEvent, handle: AreaHandle | 'draw', index?: number) => {
    e.stopPropagation();
    if (press.current || e.button !== 0 || !bounds.w || !bounds.h) return;
    // The container follows the pointer, since the box under it may change.
    containerRef.current?.setPointerCapture(e.pointerId);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    tool.startDrag(handle, toPhoto(e), index);
  };

  const move = (e: PointerEvent) => {
    const current = press.current;
    if (!current || current.id !== e.pointerId) return;
    current.moved ||= Math.max(Math.abs(e.clientX - current.x), Math.abs(e.clientY - current.y)) > TAP_SLOP;
    if (current.moved) tool.moveDrag(toPhoto(e), orientation);
  };

  const end = (e: PointerEvent) => {
    if (press.current?.id !== e.pointerId) return;
    press.current = null;
    tool.endDrag();
  };

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = ARROWS[e.key];
    if (arrow) {
      e.preventDefault();
      tool.nudge(index, e.shiftKey ? 'se' : 'move', arrow[0], arrow[1], orientation);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      tool.remove(index);
      containerRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div
      ref={containerRef}
      data-testid="hide-overlay"
      role="group"
      aria-label="Hidden areas"
      tabIndex={-1}
      className="absolute inset-0 cursor-crosshair touch-none select-none outline-none"
      onPointerDown={(e) => start(e, 'draw')}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {areas.map((area, i) => {
        const view = cropToView(area, orientation);
        const isSelected = i === selected;
        const box = {
          left: bounds.x + view.x * bounds.w,
          top: bounds.y + view.y * bounds.h,
          width: view.w * bounds.w,
          height: view.h * bounds.h,
        };
        return (
          // The outline is exactly the hidden area. The button inside can be larger, to suit a finger.
          <div
            key={i}
            data-testid="hide-box"
            style={box}
            className={`pointer-events-none absolute ${isSelected ? 'z-10 ring-2 ring-accent' : 'ring-1 ring-white/80'}`}
          >
            <button
              ref={isSelected ? selectedRef : undefined}
              type="button"
              aria-label={`${HIDE_STYLE_LABELS[area.style]} box ${i + 1}`}
              aria-pressed={isSelected}
              aria-describedby="hide-keys"
              onFocus={() => { if (!press.current) tool.select(i); }}
              onPointerDown={(e) => { start(e, 'move', i); e.currentTarget.focus({ preventScroll: true }); }}
              onKeyDown={(e) => onKeyDown(e, i)}
              className="pointer-events-auto absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 cursor-move touch-none !outline-none"
            />
            {isSelected && HANDLES.map(({ handle, align, cursor }) => (
              <div
                key={handle}
                data-testid={`hide-handle-${handle}`}
                onPointerDown={(e) => start(e, handle, i)}
                style={{ cursor, ...handlePlace(handle, box.width, box.height) }}
                className={`pointer-events-auto absolute flex h-7 w-7 touch-none coarse:h-11 coarse:w-11 ${align}`}
              >
                <div className="h-4 w-4 rounded-sm border-2 border-accent bg-white" />
              </div>
            ))}
          </div>
        );
      })}
      <span id="hide-keys" className="sr-only">Arrow keys move the box. Hold Shift to resize it. Delete removes it.</span>
    </div>
  );
}
