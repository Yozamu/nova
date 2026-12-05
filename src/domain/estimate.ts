import type { Program } from './program';
import type { RunMode } from './runner';
import type { Drill, Level, Step } from './types';
import { stepsForLevel, isMultiLevel } from './ball';

/**
 * Time estimates, from each ball's rhythm (balls per minute) and repetitions. The robot's own start-up
 * delay is not known, so these are approximations ("≈").
 */
export function passSeconds(steps: readonly Step[], bpmPct = 0): number {
  let total = 0;
  for (const s of steps) {
    if (!s.active || s.variants.length === 0) continue;
    // Variants are drawn at random: use their average.
    const avg =
      s.variants.reduce((n, b) => {
        const bpm = Math.max(30, Math.min(90, b.bpm * (1 + bpmPct / 100)));
        return n + (b.reps * 60) / bpm;
      }, 0) / s.variants.length;
    total += avg;
  }
  return total;
}

export interface RunEstimate {
  seconds: number;
  passes: number;
}

export function estimateRun(
  steps: readonly Step[],
  s: { mode: RunMode; reps: number; timeSeconds: number; pauseSeconds: number },
  bpmPct = 0,
): RunEstimate {
  const pass = passSeconds(steps, bpmPct);
  if (pass <= 0) return { seconds: 0, passes: 0 };
  if (s.mode === 'reps') {
    const passes = Math.max(1, s.reps);
    return { passes, seconds: passes * pass + (passes - 1) * s.pauseSeconds };
  }
  return {
    seconds: s.timeSeconds,
    passes: Math.max(1, Math.floor((s.timeSeconds + s.pauseSeconds) / (pass + s.pauseSeconds))),
  };
}

export function estimateDrill(
  drill: Drill,
  level: Level,
  s: { mode: RunMode; reps: number; timeSeconds: number; pauseSeconds: number },
  bpmPct = 0,
): RunEstimate {
  return estimateRun(stepsForLevel(drill, isMultiLevel(drill) ? level : 1), s, bpmPct);
}

/** Whole program: every drill, plus the rests between them (none after the last). */
export function estimateProgram(p: Program, drills: Record<string, Drill>): number {
  return p.items.reduce((total, it, i) => {
    const d = drills[it.drillId];
    const drillSeconds = d ? estimateDrill(d, it.level, it).seconds : 0;
    return total + drillSeconds + (i < p.items.length - 1 ? it.restSeconds : 0);
  }, 0);
}
