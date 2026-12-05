/**
 * Differential test of whole drill passes: with the same random draws, the new sequence builder must
 * send exactly the packet the ORIGINAL runner sends (shuffle, variants, scatter, inactive balls).
 */
import legacyHtml from '../../legacy/index.html?raw';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { encodeSequence, toHex } from '../protocol/packets';
import { ballToWire } from './ball';
import { buildSequence } from './sequence';
import type { Ball, Step } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
let legacyRunner: any;
let legacyBt: any;
const written: string[] = [];

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Converts steps to the original app's array format. */
function toLegacySteps(steps: Step[]) {
  return steps.map((step) =>
    step.variants.map((v) => {
      const w = ballToWire(v);
      return [
        w.top,
        w.bottom,
        w.height,
        w.drop,
        w.freq,
        w.reps,
        step.active ? 1 : 0,
        v.speed,
        v.spin,
        v.rotation,
        step.scatter,
      ];
    }),
  );
}

function randomBall(r: () => number): Ball {
  const half = (min: number, max: number) => Math.round((min + r() * (max - min)) * 2) / 2;
  return {
    speed: half(0, 10),
    spin: half(0, 4),
    rotation: r() < 0.5 ? 'top' : 'back',
    height: Math.round(-50 + r() * 150),
    drop: half(-8, 8),
    bpm: Math.round(30 + r() * 60),
    reps: 1 + Math.floor(r() * 3),
  };
}

function randomSteps(r: () => number): Step[] {
  const n = 1 + Math.floor(r() * 5);
  const steps: Step[] = [];
  for (let i = 0; i < n; i++) {
    const variants = Array.from({ length: 1 + Math.floor(r() * 3) }, () => randomBall(r));
    const maxScatter = 10 - Math.abs(variants[0]!.drop);
    steps.push({
      active: i === 0 || r() < 0.8,
      scatter: r() < 0.5 ? Math.min(maxScatter, Math.round(r() * 6) / 2) : 0,
      variants,
    });
  }
  return steps;
}

beforeAll(async () => {
  const html = legacyHtml;
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script'));
  localStorage.setItem('nova_countdown', '0');
  localStorage.setItem('custom_drills', JSON.stringify({}));
  legacyBt = await import('../../legacy/js/bluetooth.js');
  legacyRunner = await import('../../legacy/js/runner.js');
  legacyBt.bleState.writeChar = {
    properties: { write: true },
    writeValueWithResponse: async (arr: Uint8Array) => {
      written.push(toHex(new Uint8Array(arr)));
    },
  };
  (document.getElementById('input-reps') as HTMLInputElement).value = '1';
  (document.getElementById('input-pause') as HTMLInputElement).value = '0';
});

afterAll(() => vi.restoreAllMocks());

async function legacyPass(steps: Step[], shuffle: boolean, seed: number): Promise<string> {
  const state: any = await import('../../legacy/js/state.js');
  state.currentDrills['diff'] = { 1: toLegacySteps(steps), 2: [], 3: [], random: shuffle };
  state.setLevel(1);
  state.setMode('reps');
  const r = rng(seed);
  const spy = vi.spyOn(Math, 'random').mockImplementation(r);
  written.length = 0;
  legacyRunner.startDrillSequence('diff');
  await new Promise((res) => setTimeout(res, 0));
  await new Promise((res) => setTimeout(res, 0));
  spy.mockRestore();
  legacyRunner.stopRun();
  const packet = written.find((h) => h.startsWith('81'));
  if (!packet) throw new Error('The original runner sent no sequence');
  return packet;
}

describe('drill pass, compared with the original runner', () => {
  it('sends identical packets for 300 random drills and random draws', async () => {
    const r = rng(2024);
    for (let i = 0; i < 300; i++) {
      const steps = randomSteps(r);
      const shuffle = r() < 0.5;
      const seed = Math.floor(r() * 1e9);
      const expected = await legacyPass(steps, shuffle, seed);
      const built = buildSequence(steps, shuffle, rng(seed));
      expect(toHex(encodeSequence(built.balls)), `drill #${i}`).toBe(expected);
    }
  }, 60_000);
});
