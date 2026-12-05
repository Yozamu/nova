import { useRef, useState } from 'react';
import { vibrate } from '../platform';

const LONG_PRESS_MS = 500;
export const SWIPE_ACTION_PX = 80;

interface Options {
  /** Swipe to the right far enough. */
  onRight?: () => void;
  /** Swipe to the left far enough. */
  onLeft?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
}

/**
 * Row gestures: swipe right / left past a threshold, long press. Returns the offset to draw while
 * swiping, the pointer handlers for the row, and `consumeClick()` that tells the row's button to
 * ignore the click that follows a gesture.
 */
export function useSwipeActions({ onRight, onLeft, onLongPress, disabled }: Options) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClick = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiping = useRef(false);
  const [dx, setDx] = useState(0);

  const cancelLongPress = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const end = () => {
    cancelLongPress();
    if (swiping.current) {
      if (dx > SWIPE_ACTION_PX && onRight) {
        void vibrate(30);
        onRight();
      } else if (dx < -SWIPE_ACTION_PX && onLeft) {
        void vibrate(30);
        onLeft();
      }
      suppressClick.current = true;
    }
    swiping.current = false;
    start.current = null;
    setDx(0);
  };

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled) return;
      start.current = { x: e.clientX, y: e.clientY };
      suppressClick.current = false;
      cancelLongPress();
      if (onLongPress)
        timer.current = setTimeout(() => {
          suppressClick.current = true;
          void vibrate(30);
          onLongPress();
        }, LONG_PRESS_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!start.current || disabled) return;
      const mx = e.clientX - start.current.x;
      const my = e.clientY - start.current.y;
      if (Math.hypot(mx, my) > 10) cancelLongPress();
      if (!swiping.current && Math.abs(mx) > 14 && Math.abs(mx) > Math.abs(my) * 1.5) {
        swiping.current = true;
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      }
      if (swiping.current) setDx(Math.max(onLeft ? -140 : 0, Math.min(onRight ? 140 : 0, mx)));
    },
    onPointerUp: end,
    onPointerCancel: end,
    onPointerLeave: () => !swiping.current && cancelLongPress(),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  /** True (once) when the click comes right after a gesture and must be ignored. */
  const consumeClick = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return { dx, handlers, consumeClick };
}
