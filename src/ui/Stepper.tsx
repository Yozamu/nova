import { useEffect, useRef, useState } from 'react';
import { vibrate } from '../platform';
import { TOUCH_SLOP } from './touchGesture';

interface Props {
  label: string;
  hint?: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange(value: number): void;
  alert?: boolean;
  /** Decimals shown (default: from the step). */
  decimals?: number;
  /** Smaller variant for the home screen. */
  compact?: boolean;
  suffix?: string;
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Number field with − / + buttons (44 px touch targets). Holding a button repeats, faster and faster;
 * tapping the value lets you type it.
 */
export function Stepper({
  label,
  hint,
  value,
  step,
  min,
  max,
  onChange,
  alert,
  decimals,
  compact,
  suffix,
}: Props) {
  const digits = decimals ?? (step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0);
  const format = (v: number) => (Number.isFinite(v) ? Number(v.toFixed(digits)).toString() : '');
  const [text, setText] = useState(format(value));
  const [editing, setEditing] = useState(false);
  // Follow outside changes (the spin limit, a reset…).
  useEffect(() => {
    if (!editing) setText(format(value));
  }, [value, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const latest = useRef(value);
  latest.current = value;
  const repeat = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commit = (v: number) => {
    const clamped = Math.min(max, Math.max(min, v));
    const rounded = Number(roundTo(clamped, step).toFixed(6));
    setText(format(rounded));
    if (rounded !== latest.current) {
      latest.current = rounded;
      onChange(rounded);
    }
  };

  // A finger only acts on release (a tap) or after resting still (a hold that repeats): a touch that
  // starts a page scroll on a button changes nothing.
  const pending = useRef<{ dir: 1 | -1; x: number; y: number } | null>(null);
  const stopRepeat = () => {
    if (repeat.current) clearTimeout(repeat.current);
    repeat.current = null;
    pending.current = null;
  };
  const startRepeat = (dir: 1 | -1) => {
    stopRepeat();
    void vibrate(8);
    commit(latest.current + dir * step);
    let delay = 400;
    const tick = () => {
      commit(latest.current + dir * step);
      delay = Math.max(60, delay * 0.8);
      repeat.current = setTimeout(tick, delay);
    };
    repeat.current = setTimeout(tick, delay);
  };
  useEffect(() => stopRepeat, []);

  const btn = (dir: 1 | -1) => (
    <button
      type="button"
      aria-label={`${label} ${dir > 0 ? '+' : '−'}`}
      disabled={dir > 0 ? value >= max : value <= min}
      onPointerDown={(e) => {
        e.preventDefault();
        if (e.pointerType === 'mouse' || e.pointerType === 'pen') return startRepeat(dir);
        stopRepeat();
        pending.current = { dir, x: e.clientX, y: e.clientY };
        repeat.current = setTimeout(() => {
          pending.current = null;
          startRepeat(dir);
        }, 350);
      }}
      onPointerMove={(e) => {
        const p = pending.current;
        if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > TOUCH_SLOP) stopRepeat();
      }}
      onPointerUp={() => {
        const tap = pending.current;
        stopRepeat();
        if (tap) {
          void vibrate(8);
          commit(latest.current + tap.dir * step);
        }
      }}
      onPointerLeave={stopRepeat}
      onPointerCancel={stopRepeat}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && commit(value + dir * step)}
    >
      {dir > 0 ? '+' : '−'}
    </button>
  );

  return (
    <div className={`stepper${alert ? ' alert' : ''}${compact ? ' compact' : ''}`}>
      {label && <label>{label}</label>}
      <div className="stepper-body">
        {btn(-1)}
        <input
          type="text"
          inputMode="decimal"
          aria-label={label}
          value={editing ? text : text + (suffix ?? '')}
          onFocus={(e) => {
            setEditing(true);
            setText(format(value));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            setEditing(false);
            const v = parseFloat(text.replace(',', '.'));
            if (Number.isFinite(v)) commit(v);
            else setText(format(value));
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {btn(1)}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
