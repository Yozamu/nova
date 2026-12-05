/**
 * Differential tests: the new protocol code must produce exactly the bytes of the original app.
 * The original modules are imported from legacy/ and run in jsdom.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { md5 } from './md5';
import { encodeBall, encodeSequence, encodeTestBall, isDoneNotification, toHex } from './packets';
import { challengeResponse, onHandshakeNotification, startHandshake, type HandshakeState } from './handshake';
import { ballToWire } from '../domain/ball';
import { FACTORY_RAW, factoryDrill } from '../domain/defaults';

/* eslint-disable @typescript-eslint/no-explicit-any */
let legacy: { packBall: (...a: number[]) => Uint8Array; MD5: (s: string) => string; DEFAULT_DRILLS: any };

beforeAll(async () => {
  const bt: any = await import('../../legacy/js/bluetooth.js');
  const utils: any = await import('../../legacy/js/utils.js');
  const consts: any = await import('../../legacy/js/constants.js');
  legacy = { packBall: bt.packBall, MD5: utils.MD5, DEFAULT_DRILLS: consts.DEFAULT_DRILLS };
});

/** Deterministic pseudo-random numbers so failures are reproducible. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('md5', () => {
  it('matches the reference vectors', () => {
    expect(md5('')).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(md5('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(md5('The quick brown fox jumps over the lazy dog')).toBe('9e107d9d372bb6826bd81d3542a419d6');
  });

  it('matches the original implementation on 2000 random strings', () => {
    const r = rng(42);
    for (let i = 0; i < 2000; i++) {
      const len = Math.floor(r() * 120);
      let s = '';
      for (let j = 0; j < len; j++) s += String.fromCharCode(Math.floor(r() * (r() < 0.9 ? 128 : 0xffff)));
      expect(md5(s)).toBe(legacy.MD5(s));
    }
  });
});

describe('ball encoding', () => {
  it('matches the original packBall on 5000 random inputs, including out-of-range values', () => {
    const r = rng(7);
    const pick = (min: number, max: number, step: number) =>
      Math.round((min + r() * (max - min)) / step) * step;
    for (let i = 0; i < 5000; i++) {
      const top = pick(0, 8000, 1);
      const bottom = pick(0, 8000, 1);
      const height = pick(-80, 130, 0.5);
      const drop = pick(-14, 14, 0.5);
      const freq = pick(-20, 120, 0.1);
      const reps = pick(1, 200, 1);
      expect(toHex(encodeBall({ top, bottom, height, drop, freq, reps }))).toBe(
        toHex(legacy.packBall(top, bottom, height, drop, freq, reps)),
      );
    }
  });

  it('encodes every factory drill exactly like the original, at every level', () => {
    let checked = 0;
    for (const id of Object.keys(FACTORY_RAW)) {
      const drill = factoryDrill(id)!;
      expect(drill.shuffle).toBe(!!legacy.DEFAULT_DRILLS[id].random);
      for (const level of [1, 2, 3] as const) {
        const legacySteps: number[][][] = legacy.DEFAULT_DRILLS[id][level];
        const steps = drill.levels[level - 1]!;
        expect(steps).toHaveLength(legacySteps.length);
        steps.forEach((step, i) => {
          const legacyBall = legacySteps[i]![0]!.slice(0, 6);
          const newBytes = encodeBall(ballToWire(step.variants[0]!));
          expect(toHex(newBytes), `${id} L${level} ball ${i + 1}`).toBe(
            toHex(legacy.packBall(...legacyBall)),
          );
          checked++;
        });
      }
    }
    expect(Object.keys(FACTORY_RAW).sort()).toEqual(Object.keys(legacy.DEFAULT_DRILLS).sort());
    expect(checked).toBeGreaterThan(100);
  });
});

describe('sequence packet', () => {
  it('has the original header and layout', () => {
    const ball = { top: 3545, bottom: 2177, height: 50, drop: 5, freq: 40, reps: 1 };
    const bytes = encodeSequence([ball, ball]);
    expect(bytes).toHaveLength(7 + 48);
    expect(toHex(bytes.slice(0, 7))).toBe('81340001010000');
    expect(toHex(bytes.slice(7, 31))).toBe(toHex(legacy.packBall(3545, 2177, 50, 5, 40, 1)));
    expect(toHex(bytes.slice(31))).toBe(toHex(legacy.packBall(3545, 2177, 50, 5, 40, 1)));
  });

  it('test-ball packet equals the original handleTestBall bytes', () => {
    const ball = { top: 1000, bottom: 2000, height: 10, drop: -3, freq: 50, reps: 7 };
    const bytes = encodeTestBall(ball);
    expect(toHex(bytes.slice(0, 7))).toBe('811c0001010000');
    expect(toHex(bytes.slice(7))).toBe(toHex(legacy.packBall(1000, 2000, 10, -3, 50, 1)));
  });
});

describe('done detection', () => {
  it('finds the done marker anywhere in the notification', () => {
    expect(isDoneNotification(Uint8Array.of(0xaa, 0x00, 0x02, 0x03, 0x00, 0x05, 0x01, 0x00))).toBe(true);
    expect(isDoneNotification(Uint8Array.of(0x00, 0x02, 0x03, 0x00))).toBe(false);
  });
});

describe('handshake', () => {
  /** Drives the ORIGINAL bluetooth.js with a fake Web Bluetooth device and records what it writes. */
  async function legacyHandshake(notifications: Uint8Array[]): Promise<string[]> {
    const writes: string[] = [];
    let notify: ((e: any) => void) | null = null;
    const notifyChar = {
      properties: { notify: true },
      addEventListener: (_: string, fn: any) => {
        notify = fn;
      },
      startNotifications: async () => {},
    };
    const writeChar = {
      properties: { write: true },
      writeValueWithResponse: async (arr: Uint8Array) => {
        writes.push(toHex(new Uint8Array(arr)));
      },
    };
    const device = {
      addEventListener: () => {},
      gatt: {
        connected: true,
        connect: async () => ({
          getPrimaryService: async () => ({
            getCharacteristic: async (uuid: string) => (uuid.endsWith('ff02') ? notifyChar : writeChar),
          }),
        }),
      },
    };
    (navigator as any).bluetooth = { requestDevice: async () => device };
    const bt: any = await import('../../legacy/js/bluetooth.js');
    await bt.connectDevice();
    for (const n of notifications) {
      notify!({ target: { value: new DataView(n.buffer) } });
      await new Promise((r) => setTimeout(r, 0));
    }
    await new Promise((r) => setTimeout(r, 10));
    return writes;
  }

  function newHandshake(notifications: Uint8Array[]): string[] {
    const writes: string[] = [];
    let step = startHandshake();
    writes.push(toHex(step.send!));
    let state: HandshakeState = step.state;
    for (const n of notifications) {
      step = onHandshakeNotification(state, n);
      state = step.state;
      if (step.send) writes.push(toHex(step.send));
    }
    return writes;
  }

  it('answers the robot exactly like the original app', async () => {
    const enc = new TextEncoder();
    const challenge = enc.encode('\u0001\u0002ABCDNS1234567890XY7f3a9c');
    const ack = Uint8Array.of(0x08, 0x00);
    const notifications = [Uint8Array.of(0x01), challenge, ack, ack, ack, ack];
    const expected = await legacyHandshake(notifications);
    expect(expected).toHaveLength(5); // start, md5 answer, step 1, step 2, ready
    expect(newHandshake(notifications)).toEqual(expected);
  }, 10_000);

  it('builds the md5 answer from serial, salt and code', () => {
    const resp = challengeResponse('xxxxxxSERIAL123456CODE')!;
    expect([...resp.slice(0, 3)]).toEqual([0x08, 0x20, 0x00]);
    expect(resp).toHaveLength(35);
    expect(challengeResponse('too short')).toBeNull();
  });
});
