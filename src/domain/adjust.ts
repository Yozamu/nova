import type { WireBall } from '../protocol/packets';
import { bpmToFreq, clamp, maxSpinFor, toRpm } from '../protocol/physics';
import type { Ball } from './types';

/**
 * Session-wide adjustments applied when a ball is sent, without changing the saved drill:
 * intensity (speed and rhythm, in %), left-handed mirror and table calibration (height and drop offsets).
 */
export interface Adjust {
  speedPct: number;
  bpmPct: number;
  heightOffset: number;
  dropOffset: number;
  /** Left-handed player: the drop point is mirrored (drills are written for a right-hander). */
  mirror?: boolean;
}

export const NO_ADJUST: Adjust = { speedPct: 0, bpmPct: 0, heightOffset: 0, dropOffset: 0 };

export const isNeutral = (a: Adjust) =>
  a.speedPct === 0 && a.bpmPct === 0 && a.heightOffset === 0 && a.dropOffset === 0 && !a.mirror;

/** Side of the table where a stored drop point really lands (mirrored for a left-hander). */
export const physicalDrop = (drop: number, leftHanded: boolean) => (leftHanded && drop !== 0 ? -drop : drop);

/** Returns the wire ball unchanged when the adjustment is neutral (byte-identical to the drill). */
export function applyAdjust(wire: WireBall, ball: Ball, a: Adjust): WireBall {
  if (isNeutral(a)) return wire;
  const out = { ...wire };
  if (a.speedPct !== 0) {
    const speed = clamp(ball.speed * (1 + a.speedPct / 100), 0, 10);
    const rpm = toRpm(speed, Math.min(ball.spin, maxSpinFor(Math.round(speed * 2) / 2)), ball.rotation);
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
