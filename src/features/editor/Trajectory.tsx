import type { Ball } from '../../domain/types';
import { depthOf } from '../../domain/tableView';

/**
 * Side view of the ball's path, for orientation only: the robot does not tell the real path.
 * Height lifts the arc, speed stretches it, backspin is drawn red and topspin blue.
 */
export function Trajectory({ ball, label }: { ball: Ball; label: string }) {
  const W = 340;
  const H = 104;
  const tableY = 86;
  const netX = W / 2;
  const startX = 20;
  const startY = 54;
  // Landing point: further with speed, at the same depth as on the top views.
  const landX = netX + depthOf(ball.speed) * (W - netX - 10);
  // Apex: higher with "height"; topspin dips earlier, backspin floats.
  const apexY = Math.max(6, 46 - ((ball.height + 50) / 150) * 40 - (ball.rotation === 'back' ? 4 : 0));
  const ctrlX = ball.rotation === 'top' ? netX - 30 : netX + 10;
  const color = ball.rotation === 'top' ? 'var(--top)' : 'var(--danger)';
  return (
    <svg className="trajectory" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <rect x="0" y={tableY} width={W} height="7" rx="2" className="traj-table" />
      <rect x={netX - 2} y={tableY - 22} width="4" height="22" className="traj-net" />
      <rect x="4" y={startY - 6} width="16" height={tableY - startY + 6} rx="3" className="traj-robot" />
      <path
        d={`M ${startX} ${startY} Q ${ctrlX} ${apexY * 2 - startY / 2} ${landX} ${tableY - 3}`}
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeDasharray="6 5"
      />
      <circle cx={landX} cy={tableY - 6} r="6" fill={color} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}
