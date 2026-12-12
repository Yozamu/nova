import { useEffect, useRef } from 'react';
import { vibrate } from '../platform';
import { TOUCH_SLOP } from './touchGesture';

type Dir = 1 | -1;

/**
 * Press handlers for − / + (or ▼ / ▲) buttons: a press steps once, holding repeats faster and faster.
 * A finger only acts on release (a tap) or after resting still (a hold): a touch that starts a page
 * scroll on a button changes nothing. The mouse acts at once.
 */
export function useRepeatPress(onStep: (dir: Dir) => void) {
  const step = useRef(onStep);
  step.current = onStep;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ dir: Dir; x: number; y: number } | null>(null);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
  };
  const start = (dir: Dir) => {
    stop();
    void vibrate(8);
    step.current(dir);
    let delay = 400;
    const tick = () => {
      step.current(dir);
      delay = Math.max(60, delay * 0.8);
      timer.current = setTimeout(tick, delay);
    };
    timer.current = setTimeout(tick, delay);
  };
  useEffect(() => stop, []);

  return (dir: Dir) => ({
    onPointerDown(e: React.PointerEvent) {
      e.preventDefault();
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') return start(dir);
      stop();
      pending.current = { dir, x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => {
        pending.current = null;
        start(dir);
      }, 350);
    },
    onPointerMove(e: React.PointerEvent) {
      const p = pending.current;
      if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > TOUCH_SLOP) stop();
    },
    onPointerUp() {
      const tap = pending.current;
      stop();
      if (tap) {
        void vibrate(8);
        step.current(tap.dir);
      }
    },
    onPointerLeave: stop,
    onPointerCancel: stop,
    onKeyDown(e: React.KeyboardEvent) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        step.current(dir);
      }
    },
  });
}
