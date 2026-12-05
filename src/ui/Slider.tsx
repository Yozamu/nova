import { useEffect, useState } from 'react';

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
}

/**
 * Slider with its value next to the label; tapping the value lets you type it.
 * 44 px tall touch area.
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
  const track = (
    <div className="slider-track-wrap">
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
        {valueEl}
      </div>
    );
  }

  return (
    <div className={`slider tone-${tone}`}>
      <div className="slider-head">
        <span className="slider-label">{label}</span>
        {valueEl}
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
