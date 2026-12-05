import { useRef } from 'react';
import { clamp } from '../../protocol/physics';

interface Props {
  drop: number;
  scatter: number;
  rotation: 'top' | 'back';
  onChange(drop: number): void;
  label: string;
}

const W = 300;
const H = 120;
const PAD = 16;
const toX = (drop: number) => PAD + ((drop + 10) / 20) * (W - 2 * PAD);

/**
 * Opponent's half of the table seen from above: tap or drag to choose where the ball lands
 * (−10 = left, +10 = right, 0.5 steps). The band shows the scatter.
 */
export function TablePicker({ drop, scatter, rotation, onChange, label }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const fromEvent = (e: React.PointerEvent) => {
    const rect = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const value = clamp(Math.round(((x - PAD) / (W - 2 * PAD)) * 40 - 20) / 2, -10, 10);
    if (value !== drop) onChange(value);
  };

  return (
    <svg
      ref={svg}
      className="table-picker"
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      aria-label={label}
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={drop}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onChange(clamp(drop - 0.5, -10, 10));
        if (e.key === 'ArrowRight') onChange(clamp(drop + 0.5, -10, 10));
      }}
      onPointerDown={(e) => {
        dragging.current = true;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        fromEvent(e);
      }}
      onPointerMove={(e) => dragging.current && fromEvent(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="6" className="tp-table" />
      <line x1={W / 2} y1="2" x2={W / 2} y2={H - 2} className="tp-line" />
      <line x1="2" y1={H - 8} x2={W - 2} y2={H - 8} className="tp-net" />
      {scatter > 0 && (
        <rect
          x={toX(Math.max(-10, drop - scatter))}
          y={H / 2 - 14}
          width={toX(Math.min(10, drop + scatter)) - toX(Math.max(-10, drop - scatter))}
          height="28"
          rx="14"
          className={`tp-scatter ${rotation}`}
        />
      )}
      <circle cx={toX(drop)} cy={H / 2} r="12" className={`tp-ball ${rotation}`} />
      <text x={toX(drop)} y={H / 2 + 4} className="tp-value">
        {drop}
      </text>
    </svg>
  );
}
