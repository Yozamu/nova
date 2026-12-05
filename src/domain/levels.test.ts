import { describe, expect, it } from 'vitest';
import { isMultiLevel, makeLevels, stepsForLevel } from './ball';
import { factoryDrill } from './defaults';

describe('levels', () => {
  it('are offered only when the versions differ', () => {
    expect(isMultiLevel(factoryDrill('push(b)')!)).toBe(true);
    // Combined and complex factory drills store three identical versions.
    expect(isMultiLevel(factoryDrill('loop(b)-drive(b)')!)).toBe(false);
    expect(isMultiLevel(factoryDrill('all-random')!)).toBe(false);
  });

  it('can be made from one sequence, levels 2 and 3 with more cadence', () => {
    const steps = factoryDrill('drive(f)-drive(b)')!.levels[0]!;
    const levels = makeLevels(steps);
    expect(levels).toHaveLength(3);
    const bpm = (i: number) => levels[i]![0]!.variants[0]!.bpm;
    expect(bpm(1)).toBeGreaterThan(bpm(0));
    expect(bpm(2)).toBeGreaterThan(bpm(1));
    expect(bpm(2)).toBeLessThanOrEqual(90);
    expect(levels[1]![0]!.variants[0]!.exact).toBeUndefined();
    const drill = { ...factoryDrill('drive(f)-drive(b)')!, levels };
    expect(isMultiLevel(drill)).toBe(true);
    expect(stepsForLevel(drill, 3)).toBe(levels[2]);
  });
});
