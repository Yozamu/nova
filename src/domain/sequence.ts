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

/**
 * Draws a value among base ± spread, in steps of `unit`, keeping only the positions inside [min, max]:
 * every allowed position is equally likely (near a limit the spread becomes one-sided instead of piling
 * up on the limit).
 */
function drawWithin(
  base: number,
  spread: number,
  unit: number,
  min: number,
  max: number,
  random: RandomFn,
): number {
  const n = Math.round(spread / unit);
  const lo = Math.max(-n, Math.ceil((min - base) / unit - 1e-9));
  const hi = Math.min(n, Math.floor((max - base) / unit + 1e-9));
  if (n <= 0 || lo > hi) return clamp(base, min, max);
  const k = lo + Math.floor(random() * (hi - lo + 1));
  return base + k * unit;
}

/** Lowest and highest value a spread can reach, within the limits (for the previews). */
export function spreadRange(base: number, spread: number, min: number, max: number): [number, number] {
  return [clamp(base - spread, min, max), clamp(base + spread, min, max)];
}

/**
 * Draws the varied ball of one pass. Every value stays inside the editor's limits, and the spin never
 * goes beyond the maximum for the drawn speed: the robot only receives balls the editor could build.
 * Random numbers are consumed in a fixed order (height, speed, spin, rhythm), only for non-zero spreads.
 */
export function varyBall(ball: Ball, v: Vary, random: RandomFn): Ball {
  const out: Ball = { ...ball };
  if (v.height > 0) out.height = drawWithin(ball.height, v.height, 1, -50, 100, random);
  if (v.speed > 0) out.speed = drawWithin(ball.speed, v.speed, 0.5, 0, 10, random);
  const maxSpin = safeMaxSpin(out.speed);
  out.spin =
    v.spin > 0 ? drawWithin(ball.spin, v.spin, 0.5, 0, maxSpin, random) : Math.min(ball.spin, maxSpin);
  if (v.bpm > 0) out.bpm = drawWithin(ball.bpm, v.bpm, 1, 30, 90, random);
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
