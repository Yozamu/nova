import type { WireBall } from '../protocol/packets';
import { bpmToFreq, clamp, safeMaxSpin, toRpm } from '../protocol/physics';
import type { Ball } from './types';

/**
 * Session-wide adjustments applied when a ball is sent, without changing the saved drill:
 * intensity (speed, spin and rhythm, in %), progression, left-handed mirror and table calibration
 * (height and drop offsets).
 */
export interface Adjust {
  speedPct: number;
  bpmPct: number;
  /** Spin of every ball, in % (never beyond the maximum spin for the ball's speed). */
  spinPct?: number;
  /** Progression: speed and rhythm go up by this % at each pass, up to RAMP_CAP_PCT. */
  rampPct?: number;
  heightOffset: number;
  dropOffset: number;
  /** Left-handed player: the drop point is mirrored (drills are written for a right-hander). */
  mirror?: boolean;
}

export const NO_ADJUST: Adjust = { speedPct: 0, bpmPct: 0, heightOffset: 0, dropOffset: 0 };

/** The progression stops adding once it reaches this extra %. */
export const RAMP_CAP_PCT = 30;

export const isNeutral = (a: Adjust) =>
  a.speedPct === 0 && a.bpmPct === 0 && !a.spinPct && a.heightOffset === 0 && a.dropOffset === 0 && !a.mirror;

/** Extra % the progression adds at a pass (0 for the first pass). */
export const rampAt = (rampPct: number, passIndex: number) =>
  Math.min(RAMP_CAP_PCT, Math.max(0, rampPct) * Math.max(0, passIndex));

/** The adjustment of one pass: the progression is folded into the speed and rhythm %. */
export function forPass(a: Adjust, passIndex: number): Adjust {
  const extra = rampAt(a.rampPct ?? 0, passIndex);
  if (!extra) return a;
  return { ...a, speedPct: a.speedPct + extra, bpmPct: a.bpmPct + extra };
}

/** Side of the table where a stored drop point really lands (mirrored for a left-hander). */
export const physicalDrop = (drop: number, leftHanded: boolean) => (leftHanded && drop !== 0 ? -drop : drop);

/** Returns the wire ball unchanged when the adjustment is neutral (byte-identical to the drill). */
export function applyAdjust(wire: WireBall, ball: Ball, a: Adjust): WireBall {
  if (isNeutral(a)) return wire;
  const out = { ...wire };
  if (a.speedPct !== 0 || a.spinPct) {
    const speed = clamp(ball.speed * (1 + a.speedPct / 100), 0, 10);
    const spin = clamp(ball.spin * (1 + (a.spinPct ?? 0) / 100), 0, safeMaxSpin(speed));
    const rpm = toRpm(speed, spin, ball.rotation);
    out.top = rpm.top;
    out.bottom = rpm.bottom;
  }
  if (a.bpmPct !== 0) {
    const bpm = clamp(ball.bpm * (1 + a.bpmPct / 100), 30, 90);
    out.freq = bpmToFreq(bpm);
  }
  out.height = clamp(out.height + a.heightOffset, -50, 100);
  // Mirror first: the calibration describes the table, not the player.
  out.drop = clamp((a.mirror ? -out.drop : out.drop) + a.dropOffset, -10, 10);
  return out;
}
