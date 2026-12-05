import type { Step } from '../../domain/types';

/**
 * Mini map of the opponent's half seen from above: one dot per ball, placed by its drop point
 * (left → right) and in playing order (back → front). Blue = topspin, red = backspin, grey = inactive.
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
  const n = Math.max(1, steps.length);
  const pad = 4;
  const r = Math.max(2.5, Math.min(4.5, (height - 2 * pad) / (n * 2.2)));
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
      {steps.map((s, i) => {
        const b = s.variants[0];
        if (!b) return null;
        const x = pad + ((b.drop + 10) / 20) * (width - 2 * pad);
        const y = n === 1 ? height / 2 : pad + r + (i / (n - 1)) * (height - 2 * pad - 2 * r);
        const cls = !s.active ? 'off' : b.rotation === 'top' ? 'top' : 'back';
        return (
          <g key={i}>
            {s.scatter > 0 && s.active && (
              <line
                x1={pad + ((b.drop - s.scatter + 10) / 20) * (width - 2 * pad)}
                x2={pad + ((b.drop + s.scatter + 10) / 20) * (width - 2 * pad)}
                y1={y}
                y2={y}
                className={`scatter ${cls}`}
              />
            )}
            <circle cx={x} cy={y} r={r} className={`ball ${cls}`} />
            {s.variants.length > 1 && <circle cx={x} cy={y} r={r + 1.8} className={`variants ${cls}`} />}
          </g>
        );
      })}
    </svg>
  );
}
