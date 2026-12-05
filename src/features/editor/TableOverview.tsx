import { depthOf, landing, spreadOut } from '../../domain/tableView';
import { spreadRange } from '../../domain/sequence';
import type { Step } from '../../domain/types';

const W = 300;
const H = 104;
const PAD = 14;
const NET = 5;

interface Props {
  steps: Step[];
  leftHanded: boolean;
  /** Balls whose card is open: drawn highlighted. */
  open: Set<number>;
  label: string;
  onPick(index: number): void;
}

/**
 * Every ball of the drill on one top view of the player's half (net at the top), numbered in
 * playing order and linked by a thin line, so the whole drill stays in sight while one ball is edited.
 * Variants are drawn as rings; the random spread as a zone (scatter across, speed variation in depth).
 * Tap a ball to open its card.
 */
export function TableOverview({ steps, leftHanded, open, label, onPick }: Props) {
  const toX = (f: number) => PAD + f * (W - 2 * PAD);
  const toY = (f: number) => NET + f * (H - NET - 10);
  const spread = (scatter: number) => (scatter / 20) * (W - 2 * PAD);
  // Balls landing (almost) on the same spot are set side by side so each number stays readable.
  const placed: { x: number; y: number }[] = [];
  const points = steps.map((s) => {
    const b = s.variants[0];
    if (!b) return null;
    const p = landing(b, leftHanded);
    const y = toY(p.y);
    const pt = { x: spreadOut(placed, toX(p.x), y, 21), y };
    placed.push(pt);
    return pt;
  });
  const path = points
    .filter((p, i) => p && steps[i]!.active)
    .map((p) => `${p!.x},${p!.y}`)
    .join(' ');
  const anyOpen = open.size > 0;

  return (
    <svg className="table-overview" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
      <rect x="1.5" y="1.5" width={W - 3} height={H - 3} rx="6" className="tp-table" />
      <line x1={W / 2} y1="2" x2={W / 2} y2={H - 2} className="tp-line" />
      <line x1="2" y1={NET} x2={W - 2} y2={NET} className="tp-net" />
      {path && <polyline points={path} className="to-order" />}
      {steps.map((s, i) => {
        const pt = points[i];
        if (!pt) return null;
        const cls = !s.active ? 'off' : s.variants[0]!.rotation;
        const dim = anyOpen && !open.has(i);
        return (
          <g
            key={i}
            className={`to-ball ${cls}${dim ? ' dim' : ''}${open.has(i) ? ' current' : ''}`}
            role="button"
            aria-label={String(i + 1)}
            onClick={() => onPick(i)}
          >
            {(s.scatter > 0 || (s.vary?.speed ?? 0) > 0) &&
              (() => {
                const [slow, fast] = spreadRange(s.variants[0]!.speed, s.vary?.speed ?? 0, 0, 10);
                const top = toY(depthOf(slow)) - 9;
                const bottom = toY(depthOf(fast)) + 9;
                return (
                  <rect
                    x={pt.x - spread(s.scatter) - 9}
                    y={top}
                    width={2 * spread(s.scatter) + 18}
                    height={bottom - top}
                    rx="9"
                    className="to-scatter"
                  />
                );
              })()}
            {s.variants.slice(1).map((v, vi) => {
              const p = landing(v, leftHanded);
              return <circle key={vi} cx={toX(p.x)} cy={toY(p.y)} r="7" className="to-variant" />;
            })}
            <circle cx={pt.x} cy={pt.y} r="10" />
            <text x={pt.x} y={pt.y + 3.5}>
              {i + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
