import { useRef } from 'react';

/** Movement (px) before a touch is read as a drag or a scroll. */
export const TOUCH_SLOP = 10;

/** Keeps the moves coming to the element; harmless when the pointer is already gone. */
function capture(e: React.PointerEvent) {
  try {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
  } catch {
    // The pointer ended in between: nothing to capture.
  }
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  /** A mouse acts at once; a touch waits until it is clearly sideways. */
  dragging: boolean;
}

/**
 * Pointer handlers for a horizontal control inside a scrolling page (sliders, the table picker).
 * A mouse or pen acts on press as usual. A finger only changes the value once it has clearly moved
 * sideways: a vertical move is left to the page scroll, and a touch that only rests on the control
 * (to stop a scroll, or while scrolling) changes nothing.
 *
 * `onDragStart` gets the event where the drag starts (the press for a mouse, the first sideways move
 * for a finger); `onDrag` gets each move after it, with the distance from that start.
 * The element needs `touch-action: pan-y` so the browser keeps the vertical scroll.
 */
export function useHorizontalDrag(opts: {
  onDragStart(e: React.PointerEvent): void;
  onDrag(e: React.PointerEvent, dx: number): void;
}) {
  const g = useRef<Gesture | null>(null);
  const end = () => (g.current = null);
  return {
    onPointerDown(e: React.PointerEvent) {
      if (e.button !== 0 || g.current) return;
      const mouse = e.pointerType === 'mouse' || e.pointerType === 'pen';
      g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: mouse };
      if (mouse) {
        capture(e);
        opts.onDragStart(e);
      }
    },
    onPointerMove(e: React.PointerEvent) {
      const cur = g.current;
      if (!cur || cur.id !== e.pointerId) return;
      const dx = e.clientX - cur.x;
      const dy = e.clientY - cur.y;
      if (!cur.dragging) {
        if (Math.abs(dy) > TOUCH_SLOP && Math.abs(dy) >= Math.abs(dx)) return end(); // a scroll
        if (Math.abs(dx) <= TOUCH_SLOP || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        cur.dragging = true;
        cur.x = e.clientX;
        capture(e);
        opts.onDragStart(e);
        return;
      }
      opts.onDrag(e, dx);
    },
    onPointerUp: end,
    onPointerCancel: end,
    /** True while a finger or the mouse is dragging (to ignore the click that may follow). */
    isDragging: () => !!g.current?.dragging,
  };
}
