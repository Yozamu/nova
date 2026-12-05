import { physicalDrop } from './adjust';
import type { Ball } from './types';

/**
 * Geometry shared by every top view of the player's half (net at the top, end line at the bottom,
 * left = the player's left). Only for orientation: the robot does not report where a ball lands.
 */

/**
 * Distance from the net, 0 (net) .. 1 (end line): a faster ball lands deeper. Square root, so the
 * low speeds most drills use (2 to 5) stay apart instead of all landing near the net.
 */
export const depthOf = (speed: number) => 0.12 + Math.sqrt(Math.min(10, Math.max(0, speed)) / 10) * 0.8;

/** Moves a point sideways until it is at least `gap` away from the points already placed. */
export function spreadOut(placed: { x: number; y: number }[], x: number, y: number, gap: number): number {
  for (let k = 0; k < 8; k++) {
    const nx = x + (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * gap);
    if (placed.every((p) => Math.hypot(p.x - nx, p.y - y) >= gap)) return nx;
  }
  return x;
}

/** Left → right position 0..1 of a stored drop point, mirrored for a left-hander. */
export const sideOf = (drop: number, leftHanded: boolean) => (physicalDrop(drop, leftHanded) + 10) / 20;

/** Where the ball lands, as fractions of the half table. */
export function landing(ball: Pick<Ball, 'speed' | 'drop'>, leftHanded: boolean) {
  return { x: sideOf(ball.drop, leftHanded), y: depthOf(ball.speed) };
}

/** Stroke a stored drop point is meant for: drills are written for a right-hander (− = backhand). */
export const strokeOf = (drop: number): 'backhand' | 'forehand' | 'center' =>
  drop < -2 ? 'backhand' : drop > 2 ? 'forehand' : 'center';
