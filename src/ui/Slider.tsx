import { useEffect, useRef, useState } from 'react';
import { DownIcon, UpIcon } from './icons';
import { useRepeatPress } from './repeatPress';
import { useHorizontalDrag } from './touchGesture';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange(value: number): void;
  /** Formats the value shown next to the label. */
  format?: (v: number) => string;
  help?: string;
  /** Colour of the filled part (e.g. backspin red). */
  tone?: 'primary' | 'back' | 'top';
  /** Marks for the ends of the track. */
  minLabel?: string;
  maxLabel?: string;
  /** Fills from the middle (for ± values). */
  centered?: boolean;
  /** One line: track then value, no label shown (the label stays for screen readers). */
  inline?: boolean;
  /** ▼ / ▲ buttons next to the value, one step each (hold to repeat), for a precise value. */
  nudge?: boolean;
}

/**
 * Slider with its value next to the label; tapping the value lets you type it.
 * 44 px tall touch area. With a finger the value only moves on a clearly sideways drag, and by the
 * distance moved (no jump to the finger): scrolling the page over a slider never changes it.
 * The mouse clicks or drags to a position as usual; the keyboard uses the range input.
 */
export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  help,
  tone = 'primary',
  minLabel,
  maxLabel,
  centered,
  inline,
  nudge,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (!editing) setText(String(value));
  }, [value, editing]);
  const clampRound = (v: number) => {
    const c = Math.min(max, Math.max(min, v));
    return Number((Math.round(c / step) * step).toFixed(4));
  };
  const wrap = useRef<HTMLDivElement>(null);
  const start = useRef(value);
  const set = (v: number) => {
    const next = clampRound(v);
    if (next !== value) onChange(next);
  };
  // The buttons repeat faster than the store re-renders: step from the last value sent.
  const latest = useRef(value);
  latest.current = value;
  const press = useRepeatPress((dir) => {
    const next = clampRound(latest.current + dir * step);
    if (next === latest.current) return;
    latest.current = next;
    onChange(next);
  });
  const width = () => wrap.current?.getBoundingClientRect().width || 1;
  const atPointer = (e: React.PointerEvent) => {
    const rect = wrap.current!.getBoundingClientRect();
    return min + ((e.clientX - rect.left) / (rect.width || 1)) * (max - min);
  };
  const drag = useHorizontalDrag({
    onDragStart(e) {
      start.current = value;
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') set(atPointer(e));
    },
    onDrag(e, dx) {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') set(atPointer(e));
      else set(start.current + (dx / width()) * (max - min));
    },
  });
  const pct = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  const zero = centered ? ((0 - min) / (max - min)) * 100 : 0;
  const fillFrom = Math.min(zero, pct);
  const fillTo = Math.max(zero, pct);

  const valueEl = editing ? (
    <input
      className="slider-input"
      type="text"
      inputMode="decimal"
      autoFocus
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        setEditing(false);
        const v = parseFloat(text.replace(',', '.'));
        if (Number.isFinite(v)) onChange(clampRound(v));
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  ) : (
    <button
      type="button"
      className="slider-value"
      onClick={() => setEditing(true)}
      aria-label={`${label} : ${format ? format(value) : value}`}
    >
      {format ? format(value) : value}
    </button>
  );
  const side = nudge ? (
    <span className="slider-side">
      {valueEl}
      <span className="slider-nudge">
        <button type="button" aria-label={`${label} −`} disabled={value <= min} {...press(-1)}>
          <DownIcon />
        </button>
        <button type="button" aria-label={`${label} +`} disabled={value >= max} {...press(1)}>
          <UpIcon />
        </button>
      </span>
    </span>
  ) : (
    valueEl
  );
  const track = (
    <div
      ref={wrap}
      className="slider-track-wrap"
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
      onPointerCancel={drag.onPointerCancel}
    >
      <div className="slider-track" />
      <div className="slider-fill" style={{ left: `${fillFrom}%`, width: `${fillTo - fillFrom}%` }} />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        aria-label={label}
        onChange={(e) => onChange(clampRound(Number(e.target.value)))}
      />
    </div>
  );

  if (inline) {
    return (
      <div className={`slider inline tone-${tone}`}>
        {track}
        {side}
      </div>
    );
  }

  return (
    <div className={`slider tone-${tone}`}>
      <div className="slider-head">
        <span className="slider-label">{label}</span>
        {side}
      </div>
      {track}
      {(minLabel || maxLabel) && (
        <div className="slider-ends">
          <span>{minLabel}</span>
          <span>{maxLabel}</span>
        </div>
      )}
      {help && <div className="slider-help">{help}</div>}
    </div>
  );
}
