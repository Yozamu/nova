import { describe, expect, it } from 'vitest';
import { applyAdjust, NO_ADJUST } from './adjust';
import { ballToWire } from './ball';
import { buildSequence } from './sequence';
import { factoryDrill } from './defaults';
import { importShared } from './importShared';
import { buildLibrary } from './library';
import { encodeSequence, toHex } from '../protocol/packets';
import type { Ball } from './types';

const ball: Ball = { speed: 5, spin: 2, rotation: 'top', height: 50, drop: 2, bpm: 60, reps: 1 };

describe('session adjustments', () => {
  it('leave every factory drill byte-identical when neutral', () => {
    for (const id of ['push(b)', 'drive(f)-drive(b)', 'all-random']) {
      const steps = factoryDrill(id)!.levels[0]!;
      const a = buildSequence(steps, false, () => 0.3);
      const b = buildSequence(steps, false, () => 0.3, {
        speedPct: 0,
        bpmPct: 0,
        heightOffset: 0,
        dropOffset: 0,
      });
      expect(toHex(encodeSequence(b.balls))).toBe(toHex(encodeSequence(a.balls)));
    }
  });

  it('scale speed and rhythm, and shift height and drop within the robot limits', () => {
    const w = ballToWire(ball);
    const faster = applyAdjust(w, ball, { ...NO_ADJUST, speedPct: 20, bpmPct: -10 });
    expect(faster.top).toBeGreaterThan(w.top);
    expect(faster.bottom).toBeGreaterThan(w.bottom);
    expect(faster.freq).toBeCloseTo((54 - 30) / 0.6);
    const shifted = applyAdjust(w, ball, { ...NO_ADJUST, heightOffset: 60, dropOffset: 9 });
    expect(shifted.height).toBe(100);
    expect(shifted.drop).toBe(10);
    expect(shifted.top).toBe(w.top);
  });
});

describe('importing shared content', () => {
  const drill = { name: 'Mon exo', shuffle: false, levels: factoryDrill('push(f)')!.levels.slice(0, 1) };

  it('puts a drill in the chosen folder', () => {
    const r = importShared(buildLibrary([], null), [], { kind: 'drill', drill }, 'custom-a');
    const ids = r.lib.folders.find((f) => f.id === 'custom-a')!.drillIds;
    expect(ids).toHaveLength(1);
    expect(r.lib.drills[ids[0]!]!.name).toBe('Mon exo');
  });

  it('creates a new folder for a shared folder, with a free name', () => {
    let lib = buildLibrary([], null);
    lib = importShared(lib, [], { kind: 'folder', name: 'Club', drills: [drill, drill] }, '').lib;
    const r = importShared(lib, [], { kind: 'folder', name: 'Club', drills: [drill] }, '');
    expect(r.lib.folders.map((f) => f.name)).toContain('Club (2)');
    expect(r.lib.folders.find((f) => f.id === r.folderId)!.drillIds).toHaveLength(1);
  });

  it('rebuilds a program: factory drills by reference, others copied into a folder', () => {
    const base = {
      level: 2 as const,
      mode: 'time' as const,
      reps: 10,
      timeSeconds: 60,
      pauseSeconds: 0,
      restSeconds: 20,
    };
    const r = importShared(
      buildLibrary([], null),
      [],
      {
        kind: 'program',
        name: 'Séance',
        items: [
          { ...base, factoryId: 'push(b)' },
          { ...base, drill },
        ],
      },
      '',
    );
    const p = r.programs[0]!;
    expect(p.items.map((i) => i.drillId)[0]).toBe('push(b)');
    expect(r.lib.drills[p.items[1]!.drillId]!.name).toBe('Mon exo');
    expect(r.lib.folders.find((f) => f.id === r.folderId)!.name).toBe('Séance');
  });

  it('mirror the drop point for a left-hander, before the table calibration', () => {
    const w = ballToWire(ball);
    const lefty = applyAdjust(w, ball, { ...NO_ADJUST, mirror: true });
    expect(lefty.drop).toBe(-w.drop);
    expect(lefty.top).toBe(w.top);
    const calibrated = applyAdjust(w, ball, { ...NO_ADJUST, mirror: true, dropOffset: 1 });
    expect(calibrated.drop).toBe(-w.drop + 1);
  });
});
