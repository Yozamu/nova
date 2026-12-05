import { useEffect, useState } from 'react';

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
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

/** Number field with − / + buttons, big enough to use at the table. */
export function Stepper({ label, hint, value, step, min, max, onChange, alert, decimals }: Props) {
  const digits = decimals ?? (step < 1 ? (String(step).split('.')[1]?.length ?? 1) : 0);
  const format = (v: number) => (Number.isFinite(v) ? Number(v.toFixed(digits)).toString() : '');
  const [text, setText] = useState(format(value));
  // Follow outside changes (the spin limit, a reset…) unless the user is typing the same value.
  useEffect(() => setText(format(value)), [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (v: number) => {
    const clamped = Math.min(max, Math.max(min, v));
    const rounded = Number(roundTo(clamped, step).toFixed(6));
    setText(format(rounded));
    if (rounded !== value) onChange(rounded);
  };

  return (
    <div className={`stepper${alert ? ' alert' : ''}`}>
      {label && <label>{label}</label>}
      <div className="stepper-body">
        <button
          type="button"
          aria-label={`${label} −`}
          onClick={() => commit(value - step)}
          disabled={value <= min}
        >
          −
        </button>
        <input
          type="number"
          inputMode="decimal"
          aria-label={label}
          value={text}
          step={step}
          min={min}
          max={max}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            const v = parseFloat(text.replace(',', '.'));
            if (Number.isFinite(v)) commit(v);
            else setText(format(value));
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <button
          type="button"
          aria-label={`${label} +`}
          onClick={() => commit(value + step)}
          disabled={value >= max}
        >
          +
        </button>
      </div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
