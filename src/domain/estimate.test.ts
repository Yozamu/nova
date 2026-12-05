import { describe, expect, it } from 'vitest';
import { estimateProgram, estimateRun, passSeconds } from './estimate';
import { newStep } from './ball';
import { factoryDrill } from './defaults';
import type { Step } from './types';

const step = (bpm: number, reps = 1, active = true): Step => {
  const s = newStep();
  return { ...s, active, variants: [{ ...s.variants[0]!, bpm, reps }] };
};

describe('time estimates', () => {
  it('adds the balls of a pass from their rhythm and repetitions', () => {
    expect(passSeconds([step(60), step(30, 2), step(60, 1, false)])).toBe(1 + 4);
    expect(passSeconds([step(60)], 50)).toBeCloseTo(60 / 90);
  });

  it('reps mode counts passes and pauses; time mode estimates passes', () => {
    const steps = [step(60), step(60)];
    expect(estimateRun(steps, { mode: 'reps', reps: 10, timeSeconds: 60, pauseSeconds: 1 })).toEqual({
      passes: 10,
      seconds: 29,
    });
    expect(estimateRun(steps, { mode: 'time', reps: 10, timeSeconds: 60, pauseSeconds: 1 })).toEqual({
      passes: 20,
      seconds: 60,
    });
  });

  it('sums a program with the rests between drills', () => {
    const d = factoryDrill('push(b)')!;
    const item = {
      id: 'i',
      drillId: 'push(b)',
      level: 1 as const,
      mode: 'time' as const,
      reps: 1,
      timeSeconds: 60,
      pauseSeconds: 0,
      restSeconds: 30,
    };
    const p = { id: 'p', name: 'P', updatedAt: '', items: [item, { ...item, id: 'j' }] };
    expect(estimateProgram(p, { 'push(b)': d })).toBe(60 + 30 + 60);
  });
});
