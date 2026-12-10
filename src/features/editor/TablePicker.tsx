import { useRef } from 'react';
import { clamp } from '../../protocol/physics';
import { physicalDrop } from '../../domain/adjust';
import { depthOf } from '../../domain/tableView';
import { useHorizontalDrag } from '../../ui/touchGesture';
import { spreadRange } from '../../domain/sequence';

interface Props {
  drop: number;
  /** Speed of the ball: sets how deep it is drawn. */
  speed: number;
  scatter: number;
  /** ± speed of the random variation: the zone goes from the slowest to the fastest ball. */
  speedSpread?: number;
  rotation: 'top' | 'back';
  leftHanded: boolean;
  /** Names of the backhand and forehand sides. */
  backhand: string;
  forehand: string;
  onChange(drop: number): void;
  label: string;
}

const W = 300;
const H = 132;
const PAD = 16;
const NET = 6;
const toX = (physical: number) => PAD + ((physical + 10) / 20) * (W - 2 * PAD);
const toY = (speed: number) => NET + depthOf(speed) * (H - NET - 8);

/**
 * The player's half seen from above, net at the top: tap or drag sideways to choose where the ball
 * lands (left → right, 0.5 steps). A finger that scrolls the page over the table changes nothing. The ball is drawn deeper when it is faster; the zone shows the random
 * spread (scatter across, speed variation in depth).
 * A left-hander sees the drill mirrored (forehand and backhand swap sides).
 */
export function TablePicker(p: Props) {
  const { drop, speed, scatter, rotation, leftHanded, onChange, label } = p;
  const [slow, fast] = spreadRange(speed, p.speedSpread ?? 0, 0, 10);
  const svg = useRef<SVGSVGElement>(null);
  const shown = physicalDrop(drop, leftHanded);
  const set = (physical: number) => {
    const stored = physicalDrop(clamp(physical, -10, 10), leftHanded);
    if (stored !== drop) onChange(stored);
  };

  const fromEvent = (e: { clientX: number }) => {
    const rect = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    set(Math.round(((x - PAD) / (W - 2 * PAD)) * 40 - 20) / 2);
  };

  const drag = useHorizontalDrag({ onDragStart: fromEvent, onDrag: fromEvent });
  const y = toY(speed);
  const lo = toX(Math.max(-10, shown - scatter));
  const hi = toX(Math.min(10, shown + scatter));
  return (
    <svg
      ref={svg}
      className="table-picker"
      viewBox={`0 0 ${W} ${H}`}
      role="slider"
      aria-label={label}
      aria-valuemin={-10}
      aria-valuemax={10}
      aria-valuenow={shown}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') set(shown - 0.5);
        if (e.key === 'ArrowRight') set(shown + 0.5);
      }}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
      onPointerCancel={drag.onPointerCancel}
      // A tap (no drag): the browser sends no click for a touch that only stopped a scroll.
      onClick={fromEvent}
    >
      <rect x="2" y="2" width={W - 4} height={H - 4} rx="6" className="tp-table" />
      <line x1={W / 2} y1="2" x2={W / 2} y2={H - 2} className="tp-line" />
      <line x1="2" y1={NET} x2={W - 2} y2={NET} className="tp-net" />
      <text x={12} y={H - 10} className="tp-side">
        {leftHanded ? p.forehand : p.backhand}
      </text>
      <text x={W - 12} y={H - 10} className="tp-side end">
        {leftHanded ? p.backhand : p.forehand}
      </text>
      {(scatter > 0 || fast > slow) && (
        <rect
          x={lo - 14}
          y={toY(slow) - 14}
          width={hi - lo + 28}
          height={toY(fast) - toY(slow) + 28}
          rx="14"
          className={`tp-scatter ${rotation}`}
        />
      )}
      <circle cx={toX(shown)} cy={y} r="12" className={`tp-ball ${rotation}`} />
      <text x={toX(shown)} y={y + 4} className="tp-value">
        {Math.abs(drop)}
      </text>
    </svg>
  );
}
