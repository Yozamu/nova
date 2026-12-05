import type { WireBall } from '../protocol/packets';
import { clamp, safeMaxSpin } from '../protocol/physics';
import { ballToWire } from './ball';
import { applyAdjust, NO_ADJUST, type Adjust } from './adjust';
import type { Ball, Step, Vary } from './types';

export type RandomFn = () => number;

/** What the user sees of one ball of the pass: its spin type and where it lands. */
export interface PassBall {
  rotation: 'top' | 'back';
  drop: number;
  reps: number;
}

export const hasVary = (v: Vary | undefined): v is Vary =>
  !!v && (v.height > 0 || v.speed > 0 || v.spin > 0 || v.bpm > 0);

/** Draws a value among base ± spread, in steps of `unit` (every position equally likely). */
function drawAround(base: number, spread: number, unit: number, random: RandomFn): number {
  const n = Math.round(spread / unit);
  if (n <= 0) return base;
  const k = Math.floor(random() * (2 * n + 1)) - n;
  return base + k * unit;
}

/**
 * Draws the varied ball of one pass. Every value is clamped to the editor's limits, and the spin never
 * goes beyond the maximum for the drawn speed: the robot only receives balls the editor could build.
 * Random numbers are consumed in a fixed order (height, speed, spin, rhythm), only for non-zero spreads.
 */
export function varyBall(ball: Ball, v: Vary, random: RandomFn): Ball {
  const out: Ball = { ...ball };
  if (v.height > 0) out.height = clamp(drawAround(ball.height, v.height, 1, random), -50, 100);
  if (v.speed > 0) out.speed = clamp(drawAround(ball.speed, v.speed, 0.5, random), 0, 10);
  if (v.spin > 0) out.spin = drawAround(ball.spin, v.spin, 0.5, random);
  out.spin = clamp(out.spin, 0, safeMaxSpin(out.speed));
  if (v.bpm > 0) out.bpm = clamp(drawAround(ball.bpm, v.bpm, 1, random), 30, 90);
  // Exact factory values describe the unvaried ball only.
  if (v.speed > 0 || v.spin > 0 || v.bpm > 0) delete out.exact;
  return out;
}

export interface BuiltSequence {
  balls: WireBall[];
  /** The balls in the order drawn for this pass (after shuffle, variants and scatter). */
  played: PassBall[];
  /** Balls the robot will actually throw (a ball with reps 3 throws 3). */
  ballsThrown: number;
}

/**
 * Builds one pass of a drill, consuming random numbers in exactly the same order as the original
 * runner: shuffle (Fisher-Yates) if enabled, then for each step the variant draw, then the scatter draw.
 * The variation of the other settings (not in the original) is drawn last, for steps that have one.
 * All the repetitions of a ball share its draw: they are sent as one record, as the original does.
 */
export function buildSequence(
  steps: readonly Step[],
  shuffle: boolean,
  random: RandomFn,
  adjust: Adjust = NO_ADJUST,
): BuiltSequence {
  let order = steps.filter((s) => s.active);
  if (shuffle) {
    order = [...order];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
  }

  const balls: WireBall[] = [];
  const played: PassBall[] = [];
  let ballsThrown = 0;
  for (const step of order) {
    const drawn = step.variants[Math.floor(random() * step.variants.length)]!;
    let wire = ballToWire(drawn);
    if (step.scatter > 0) {
      // Same arithmetic as the original (span computed from min/max, not 2 × scatter).
      const minDrop = wire.drop - step.scatter;
      const maxDrop = wire.drop + step.scatter;
      const span = maxDrop - minDrop;
      const positions = Math.floor(span / 0.5);
      if (positions > 0) {
        const pick = Math.floor(random() * (positions + 1));
        wire.drop = clamp(minDrop + pick * 0.5, -10, 10);
      }
    }
    // Drawn after the scatter, so drills without variation consume the same numbers as the original.
    const variant = hasVary(step.vary) ? varyBall(drawn, step.vary, random) : drawn;
    if (variant !== drawn) wire = { ...ballToWire(variant), drop: wire.drop };
    const sent = applyAdjust(wire, variant, adjust);
    balls.push(sent);
    played.push({ rotation: variant.rotation, drop: sent.drop, reps: sent.reps });
    ballsThrown += Number.isFinite(wire.reps) ? wire.reps : 1;
  }
  return { balls, played, ballsThrown };
}

export const hasActiveSteps = (steps: readonly Step[]) =>
  steps.some((s) => s.active && s.variants.length > 0);
