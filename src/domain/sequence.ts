import type { WireBall } from '../protocol/packets';
import { clamp } from '../protocol/physics';
import { ballToWire } from './ball';
import { applyAdjust, NO_ADJUST, type Adjust } from './adjust';
import type { Step } from './types';

export type RandomFn = () => number;

/** What the user sees of one ball of the pass: its spin type and where it lands. */
export interface PassBall {
  rotation: 'top' | 'back';
  drop: number;
  reps: number;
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
    const variant = step.variants[Math.floor(random() * step.variants.length)]!;
    const wire = ballToWire(variant);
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
    const sent = applyAdjust(wire, variant, adjust);
    balls.push(sent);
    played.push({ rotation: variant.rotation, drop: sent.drop, reps: sent.reps });
    ballsThrown += Number.isFinite(wire.reps) ? wire.reps : 1;
  }
  return { balls, played, ballsThrown };
}

export const hasActiveSteps = (steps: readonly Step[]) =>
  steps.some((s) => s.active && s.variants.length > 0);
