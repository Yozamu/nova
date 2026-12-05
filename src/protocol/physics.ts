import { RPM_MAX, RPM_MIN } from './constants';

export type Rotation = 'top' | 'back';

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Maximum spin allowed for a given speed (keys are speeds in 0.5 steps). */
export const SPIN_LIMITS: Readonly<Record<string, number>> = {
  '0': 2,
  '0.5': 3,
  '1': 4,
  '1.5': 5,
  '2': 6,
  '2.5': 7,
  '3': 8,
  '3.5': 9,
  '4': 10,
  '4.5': 10,
  '5': 9,
  '5.5': 8,
  '6': 8,
  '6.5': 7,
  '7': 6,
  '7.5': 5,
  '8': 4,
  '8.5': 3,
  '9': 2,
  '9.5': 1,
  '10': 0,
};

/** Same lookup as the original (`SPIN_LIMITS[speed.toString()] ?? 10`). */
export function maxSpinFor(speed: number): number {
  return SPIN_LIMITS[speed.toString()] ?? 10;
}

/**
 * Maximum spin for any speed, also between two 0.5 steps (a speed scaled by the intensity): the lower
 * limit of the two neighbouring steps, so a computed ball never goes beyond what the editor allows.
 */
export function safeMaxSpin(speed: number): number {
  const s = clamp(speed, 0, 10);
  return Math.min(maxSpinFor(Math.floor(s * 2) / 2), maxSpinFor(Math.ceil(s * 2) / 2));
}

/** Speed/spin/rotation (UI values) → motor RPMs, exactly as the original app computes them. */
export function toRpm(speed: number, spin: number, rotation: Rotation): { top: number; bottom: number } {
  const base = 970 + 630.5 * speed;
  const spinFactor = 342 * spin;
  const top = rotation === 'top' ? base + spinFactor : base - spinFactor;
  const bottom = rotation === 'top' ? base - spinFactor : base + spinFactor;
  return {
    top: Math.round(clamp(top, RPM_MIN, RPM_MAX)),
    bottom: Math.round(clamp(bottom, RPM_MIN, RPM_MAX)),
  };
}

/** Motor RPMs → nearest speed/spin (0.5 steps) and rotation. */
export function fromRpm(top: number, bottom: number): { speed: number; spin: number; rotation: Rotation } {
  const rotation: Rotation = top >= bottom ? 'top' : 'back';
  const speedRaw = ((top + bottom) / 2 - 970) / 630.5;
  const spinRaw = Math.abs(top - bottom) / 2 / 342;
  return { speed: Math.round(speedRaw * 2) / 2, spin: Math.round(spinRaw * 2) / 2, rotation };
}

/** Balls per minute shown in the UI ↔ the 0–100 "frequency" sent to the robot. */
export const bpmToFreq = (bpm: number) => (bpm - 30) / 0.6;
export const freqToBpm = (freq: number) => Math.round(30 + freq * 0.6);

export const BPM_MIN = 30;
export const BPM_MAX = 90;
