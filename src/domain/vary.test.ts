import { describe, expect, it } from 'vitest';
import { applyAdjust, forPass, NO_ADJUST, RAMP_CAP_PCT } from './adjust';
import { ballToWire, normalizeStep } from './ball';
import { buildSequence, varyBall } from './sequence';
import { maxSpinFor, safeMaxSpin, toRpm } from '../protocol/physics';
import { VARY_MAX, type Ball, type Step } from './types';

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Highest and lowest motor speeds the editor can produce (every speed/spin/rotation it allows). */
function editorEnvelope() {
  let max = 0;
  let min = Infinity;
  for (let speed = 0; speed <= 10; speed += 0.5)
    for (let spin = 0; spin <= maxSpinFor(speed); spin += 0.5)
      for (const rotation of ['top', 'back'] as const) {
        const r = toRpm(speed, spin, rotation);
        max = Math.max(max, r.top, r.bottom);
        min = Math.min(min, r.top, r.bottom);
      }
  return { max, min };
}

const ball: Ball = { speed: 5, spin: 3, rotation: 'top', height: 50, drop: 0, bpm: 60, reps: 1 };

describe('variation of the other settings', () => {
  it('keeps every drawn value inside the editor limits', () => {
    const r = rng(7);
    for (let i = 0; i < 2000; i++) {
      const speed = Math.round(r() * 20) / 2;
      const b: Ball = {
        speed,
        spin: Math.round(r() * 2 * maxSpinFor(speed)) / 2,
        rotation: r() < 0.5 ? 'top' : 'back',
        height: Math.round(-50 + r() * 150),
        drop: 0,
        bpm: Math.round(30 + r() * 60),
        reps: 1,
      };
      const v = varyBall(b, VARY_MAX, r);
      expect(v.speed).toBeGreaterThanOrEqual(0);
      expect(v.speed).toBeLessThanOrEqual(10);
      expect(v.spin).toBeGreaterThanOrEqual(0);
      expect(v.spin).toBeLessThanOrEqual(maxSpinFor(v.speed));
      expect(v.height).toBeGreaterThanOrEqual(-50);
      expect(v.height).toBeLessThanOrEqual(100);
      expect(v.bpm).toBeGreaterThanOrEqual(30);
      expect(v.bpm).toBeLessThanOrEqual(90);
    }
  });

  it('never sends motor speeds outside what the editor can already send, even with intensity', () => {
    const env = editorEnvelope();
    const r = rng(11);
    for (let i = 0; i < 300; i++) {
      const steps: Step[] = [0, 1, 2].map(() => {
        const speed = Math.round(r() * 20) / 2;
        return {
          active: true,
          scatter: 0,
          vary: VARY_MAX,
          variants: [{ ...ball, speed, spin: Math.round(r() * 2 * maxSpinFor(speed)) / 2 }],
        };
      });
      const adjust = forPass({ ...NO_ADJUST, speedPct: 30, spinPct: 30, rampPct: 5 }, 20);
      for (const w of buildSequence(steps, true, r, adjust).balls) {
        expect(Math.max(w.top, w.bottom)).toBeLessThanOrEqual(env.max);
        expect(Math.min(w.top, w.bottom)).toBeGreaterThanOrEqual(env.min);
      }
    }
  });

  it('draws nothing more for steps without variation (same packets as the original)', () => {
    const steps: Step[] = [{ active: true, scatter: 2, variants: [ball, { ...ball, drop: 3 }] }];
    let calls = 0;
    const counted = () => {
      calls++;
      return 0.4;
    };
    buildSequence(steps, false, counted);
    expect(calls).toBe(2); // variant, then scatter
  });

  it('applies one draw to every repetition of a ball (sent as one record)', () => {
    const steps: Step[] = [
      { active: true, scatter: 0, vary: { ...VARY_MAX }, variants: [{ ...ball, reps: 4 }] },
    ];
    const { balls } = buildSequence(steps, false, () => 0.99);
    expect(balls).toHaveLength(1);
    expect(balls[0]!.reps).toBe(4);
    expect(balls[0]!.height).toBe(70);
  });

  it('spreads evenly over the allowed values instead of piling up on a limit', () => {
    // Spin 6 is the maximum at speed 2: ±2 can only go down, to 4, 4.5, 5, 5.5 or 6.
    const atMax: Ball = { ...ball, speed: 2, spin: 6 };
    const counts = new Map<number, number>();
    for (let i = 0; i < 500; i++) {
      const v = varyBall(atMax, { height: 0, speed: 0, spin: 2, bpm: 0 }, () => (i + 0.5) / 500);
      counts.set(v.spin, (counts.get(v.spin) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([4, 4.5, 5, 5.5, 6]);
    for (const n of counts.values()) expect(n).toBe(100);
    // Same near the bottom of the height range.
    const low: Ball = { ...ball, height: -48 };
    const heights = new Set<number>();
    for (let i = 0; i < 100; i++)
      heights.add(varyBall(low, { height: 5, speed: 0, spin: 0, bpm: 0 }, () => i / 100).height);
    expect(Math.min(...heights)).toBe(-50);
    expect(heights.size).toBe(8); // -50 .. -43
  });

  it('only keeps a variation that changes something, within its limits', () => {
    const step: Step = {
      active: true,
      scatter: 0,
      vary: { height: 0, speed: 0, spin: 0, bpm: 0 },
      variants: [ball],
    };
    expect(normalizeStep(step).vary).toBeUndefined();
    expect(normalizeStep({ ...step, vary: { height: 99, speed: 0.3, spin: 0, bpm: 0 } }).vary).toEqual({
      height: VARY_MAX.height,
      speed: 0.5,
      spin: 0,
      bpm: 0,
    });
  });
});

describe('spin intensity and progression', () => {
  it('scales the spin without going beyond the maximum for the speed', () => {
    const w = ballToWire(ball);
    const more = applyAdjust(w, ball, { ...NO_ADJUST, spinPct: 30 });
    expect(more).toMatchObject(toRpm(5, 3.9, 'top'));
    const capped: Ball = { ...ball, speed: 4.5, spin: 10 };
    expect(applyAdjust(ballToWire(capped), capped, { ...NO_ADJUST, spinPct: 30 })).toMatchObject(
      toRpm(4.5, 10, 'top'),
    );
    const less = applyAdjust(w, ball, { ...NO_ADJUST, spinPct: -50 });
    expect(less).toMatchObject(toRpm(5, 1.5, 'top'));
  });

  it('uses the stricter neighbouring limit for a speed between two steps', () => {
    expect(safeMaxSpin(4.7)).toBe(9); // 4.5 allows 10, 5 allows 9
    const fast: Ball = { ...ball, speed: 4.5, spin: 10 };
    expect(applyAdjust(ballToWire(fast), fast, { ...NO_ADJUST, speedPct: 5 })).toMatchObject(
      toRpm(4.725, 9, 'top'),
    );
  });

  it('adds the progression from the second pass and stops at its cap', () => {
    const a = { ...NO_ADJUST, speedPct: 10, rampPct: 4 };
    expect(forPass(a, 0)).toBe(a);
    expect(forPass(a, 2)).toMatchObject({ speedPct: 18, bpmPct: 8 });
    expect(forPass(a, 100)).toMatchObject({ speedPct: 10 + RAMP_CAP_PCT, bpmPct: RAMP_CAP_PCT });
  });
});
