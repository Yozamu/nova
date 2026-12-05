import { clamp } from './physics';
import { MSG_DONE_HEX, RPM_MAX, RPM_MIN } from './constants';

/** One ball, in the units the robot expects. */
export interface WireBall {
  top: number; // upper motor RPM
  bottom: number; // lower motor RPM
  height: number; // -50..100
  drop: number; // -10 (left) .. 10 (right)
  freq: number; // 0..100
  reps: number;
}

/** 24-byte little-endian ball record (identical to the original `packBall`). */
export function encodeBall(b: WireBall): Uint8Array {
  const buf = new ArrayBuffer(24);
  const v = new DataView(buf);
  v.setUint32(0, clamp(b.top, RPM_MIN, RPM_MAX), true);
  v.setUint32(4, clamp(b.bottom, RPM_MIN, RPM_MAX), true);
  v.setFloat32(8, ((clamp(b.height, -50, 100) + 50) / 150) * 50 - 20, true);
  v.setFloat32(12, ((clamp(b.drop, -10, 10) + 10) / 20) * 44 - 22, true);
  v.setFloat32(16, clamp(b.freq, 0, 100) / 100 + 0.5, true);
  v.setUint32(20, b.reps, true);
  return new Uint8Array(buf);
}

/** Sequence packet: 0x81, u16 length, 1, u16 1, 0, then the 24-byte balls. */
export function encodeSequence(balls: readonly WireBall[]): Uint8Array {
  const out = new Uint8Array(7 + balls.length * 24);
  const v = new DataView(out.buffer);
  v.setUint8(0, 0x81);
  v.setUint16(1, 4 + balls.length * 24, true);
  v.setUint8(3, 1);
  v.setUint16(4, 1, true);
  v.setUint8(6, 0);
  balls.forEach((b, i) => out.set(encodeBall(b), 7 + i * 24));
  return out;
}

/** "Test ball" from the editor: a one-ball sequence played once. */
export const encodeTestBall = (b: WireBall) => encodeSequence([{ ...b, reps: 1 }]);

export function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** True when a notification tells that the robot finished the sequence (same check as the original). */
export function isDoneNotification(bytes: Uint8Array): boolean {
  return toHex(bytes).includes(MSG_DONE_HEX);
}
