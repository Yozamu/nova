import type { WireBall } from '../protocol/packets';
import { bpmToFreq, clamp, freqToBpm, fromRpm, maxSpinFor, toRpm } from '../protocol/physics';
import type { Ball, Drill, Level, Step } from './types';

export function ballToWire(ball: Ball): WireBall {
  const rpm = ball.exact ?? toRpm(ball.speed, ball.spin, ball.rotation);
  return {
    top: rpm.top,
    bottom: rpm.bottom,
    height: ball.height,
    drop: ball.drop,
    freq: ball.exact ? ball.exact.freq : bpmToFreq(ball.bpm),
    reps: ball.reps,
  };
}

/** Builds a ball from raw robot values (factory presets, old CSV format). */
export function ballFromWire(w: Omit<WireBall, 'reps'> & { reps: number }): Ball {
  const { speed, spin, rotation } = fromRpm(w.top, w.bottom);
  const ball: Ball = {
    speed: clamp(speed, 0, 10),
    spin: clamp(spin, 0, 10),
    rotation,
    height: w.height,
    drop: w.drop,
    bpm: freqToBpm(w.freq),
    reps: w.reps,
  };
  const recomputed = toRpm(ball.speed, ball.spin, ball.rotation);
  if (recomputed.top !== w.top || recomputed.bottom !== w.bottom || bpmToFreq(ball.bpm) !== w.freq) {
    ball.exact = { top: w.top, bottom: w.bottom, freq: w.freq };
  }
  return ball;
}

/**
 * Applies the editor's limits, like the original "Save" button does. Exact factory values are kept:
 * the editor removes them from a ball as soon as that ball is changed.
 */
export function normalizeBall(b: Ball): Ball {
  const speed = clamp(b.speed, 0, 10);
  const spin = clamp(b.spin, 0, maxSpinFor(speed));
  const out: Ball = {
    speed,
    spin,
    rotation: b.rotation,
    height: clamp(b.height, -50, 100),
    drop: clamp(b.drop, -10, 10),
    bpm: clamp(b.bpm, 30, 90),
    reps: clamp(Math.round(b.reps), 1, 200),
  };
  if (b.exact) out.exact = b.exact;
  return out;
}

export const maxScatterFor = (drop: number) => 10 - Math.abs(drop);

export function normalizeStep(s: Step): Step {
  const variants = s.variants.map(normalizeBall);
  const firstDrop = variants[0]?.drop ?? 0;
  return {
    active: s.active,
    scatter: clamp(s.scatter, 0, maxScatterFor(firstDrop)),
    variants,
  };
}

export const roundHalf = (v: number) => Math.round(v * 2) / 2;

export const newBall = (): Ball => ({
  speed: 5,
  spin: 2,
  rotation: 'top',
  height: 50,
  drop: 0,
  bpm: 60,
  reps: 1,
});

export const newStep = (): Step => ({ active: true, scatter: 0, variants: [newBall()] });

/** Steps played for a level: single-level drills use the same sequence for every level. */
export function stepsForLevel(drill: Drill, level: Level): Step[] {
  if (drill.levels.length === 1) return drill.levels[0] ?? [];
  return drill.levels[level - 1] ?? [];
}

export const isMultiLevel = (drill: Drill) => drill.levels.length > 1;

export function countBalls(steps: Step[]): number {
  return steps.filter((s) => s.active).reduce((n, s) => n + (s.variants[0]?.reps ?? 1), 0);
}
