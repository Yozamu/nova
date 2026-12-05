import type { Ball, Vary } from '../../domain/types';
import { depthOf } from '../../domain/tableView';
import { spreadRange } from '../../domain/sequence';

const W = 340;
const H = 104;
const TABLE_Y = 86;
const NET_X = W / 2;
const START_X = 20;
const START_Y = 54;

/** Path and landing point for a speed and a height (same model as the top views). */
function arc(speed: number, height: number, rotation: Ball['rotation']) {
  // Landing point: further with speed, at the same depth as on the top views.
  const landX = NET_X + depthOf(speed) * (W - NET_X - 10);
  // Apex: higher with "height"; topspin dips earlier, backspin floats.
  const apexY = Math.max(6, 46 - ((height + 50) / 150) * 40 - (rotation === 'back' ? 4 : 0));
  const ctrlX = rotation === 'top' ? NET_X - 30 : NET_X + 10;
  return {
    landX,
    d: `M ${START_X} ${START_Y} Q ${ctrlX} ${apexY * 2 - START_Y / 2} ${landX} ${TABLE_Y - 3}`,
  };
}

/**
 * Side view of the ball's path, for orientation only: the robot does not tell the real path.
 * Height lifts the arc, speed stretches it, backspin is drawn red and topspin blue. With a random
 * variation of height or speed, the lowest/shortest and highest/longest paths are drawn faintly.
 */
export function Trajectory({ ball, vary, label }: { ball: Ball; vary?: Vary; label: string }) {
  const color = ball.rotation === 'top' ? 'var(--top)' : 'var(--danger)';
  const main = arc(ball.speed, ball.height, ball.rotation);
  const [slow, fast] = spreadRange(ball.speed, vary?.speed ?? 0, 0, 10);
  const [low, high] = spreadRange(ball.height, vary?.height ?? 0, -50, 100);
  const varies = fast > slow || high > low;
  const min = arc(slow, low, ball.rotation);
  const max = arc(fast, high, ball.rotation);
  return (
    <svg className="trajectory" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x="0" y={TABLE_Y} width={W} height="7" rx="2" className="traj-table" />
      <rect x={NET_X - 2} y={TABLE_Y - 22} width="4" height="22" className="traj-net" />
      <rect x="4" y={START_Y - 6} width="16" height={TABLE_Y - START_Y + 6} rx="3" className="traj-robot" />
      {varies && (
        <g className="traj-spread" stroke={color} fill="none" strokeWidth="2">
          <path d={min.d} />
          <path d={max.d} />
          {max.landX > min.landX && (
            <rect
              x={min.landX - 6}
              y={TABLE_Y - 12}
              width={max.landX - min.landX + 12}
              height="12"
              rx="6"
              fill={color}
              stroke="none"
            />
          )}
        </g>
      )}
      <path d={main.d} fill="none" stroke={color} strokeWidth="3" strokeDasharray="6 5" />
      <circle cx={main.landX} cy={TABLE_Y - 6} r="6" fill={color} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
