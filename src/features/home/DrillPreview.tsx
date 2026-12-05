import { useApp } from '../../app/store';
import { landing, spreadOut } from '../../domain/tableView';
import type { Step } from '../../domain/types';

/**
 * Mini map of the player's half seen from above (net at the top): one dot per ball where it lands,
 * left → right by its drop point and deeper with speed. A thin line links the balls in playing order.
 * Blue = topspin, red = backspin, grey = inactive. Mirrored for a left-hander.
 */
export function DrillPreview({
  steps,
  width = 56,
  height = 34,
}: {
  steps: Step[];
  width?: number;
  height?: number;
}) {
  const leftHanded = useApp((s) => s.settings.leftHanded);
  const pad = 4;
  const r = Math.max(2.5, Math.min(4, height / 9));
  const toX = (f: number) => pad + f * (width - 2 * pad);
  const toY = (f: number) => 2 + f * (height - 4);
  // Balls landing on the same spot are spread side by side so each one stays visible.
  const placed: { x: number; y: number }[] = [];
  const points = steps.map((s) => {
    const b = s.variants[0];
    if (!b) return null;
    const p = landing(b, leftHanded);
    const y = toY(p.y);
    const pt = { x: spreadOut(placed, toX(p.x), y, r * 2.1), y, s, b };
    placed.push(pt);
    return pt;
  });
  const path = points
    .filter((p) => p && p.s.active)
    .map((p) => `${p!.x},${p!.y}`)
    .join(' ');
  return (
    <svg
      className="drill-preview"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden
    >
      <rect x="0.5" y="0.5" width={width - 1} height={height - 1} rx="3" className="table" />
      <line x1={width / 2} y1="1" x2={width / 2} y2={height - 1} className="center" />
      <line x1="1" y1="1.5" x2={width - 1} y2="1.5" className="net" />
      {points.length > 1 && <polyline points={path} className="order" />}
      {points.map((p, i) => {
        if (!p) return null;
        const { s, b, x, y } = p;
        const cls = !s.active ? 'off' : b.rotation === 'top' ? 'top' : 'back';
        const spread = (s.scatter / 20) * (width - 2 * pad);
        return (
          <g key={i}>
            {s.scatter > 0 && s.active && (
              <line x1={x - spread} x2={x + spread} y1={y} y2={y} className={`scatter ${cls}`} />
            )}
            <circle cx={x} cy={y} r={r} className={`ball ${cls}`} />
            {s.variants.length > 1 && <circle cx={x} cy={y} r={r + 1.8} className={`variants ${cls}`} />}
          </g>
        );
      })}
    </svg>
  );
}
