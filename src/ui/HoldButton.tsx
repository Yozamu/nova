import { useRef, useState, type ReactNode } from 'react';
import { vibrate } from '../platform';

/**
 * Button that acts only when held for `ms` (a stray tap does nothing). The fill shows the progress.
 * With the keyboard, Enter or Space acts at once.
 */
export function HoldButton({
  children,
  onHold,
  ms = 900,
  className = '',
  label,
}: {
  children: ReactNode;
  onHold(): void;
  ms?: number;
  className?: string;
  label: string;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      className={`hold-btn ${className}${holding ? ' holding' : ''}`}
      style={{ ['--hold-ms' as string]: `${ms}ms` }}
      onPointerDown={(e) => {
        e.preventDefault();
        setHolding(true);
        timer.current = setTimeout(() => {
          timer.current = null;
          setHolding(false);
          void vibrate(60);
          onHold();
        }, ms);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onHold();
        }
      }}
    >
      <span className="hold-fill" aria-hidden />
      <span className="hold-text">{children}</span>
    </button>
  );
}
