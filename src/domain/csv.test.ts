import { beforeAll, describe, expect, it } from 'vitest';
import { ballToWire } from './ball';
import { exportCsv, importCsv } from './csv';
import { buildLibrary } from './library';
import { encodeBall, toHex } from '../protocol/packets';

/* eslint-disable @typescript-eslint/no-explicit-any */
let legacyState: any;
let legacyBt: any;

beforeAll(async () => {
  legacyBt = await import('../../legacy/js/bluetooth.js');
  legacyState = await import('../../legacy/js/state.js');
  legacyState.initData();
});

const SAMPLE = `Set;Ball;Name;Speed;Spin;Type;Height;Drop;BPM;Reps
A;1;Revers coupé;7.5;5;back;50;-5;40;1
A;1;Revers coupé;6;3;top;40;5;55;2
A;2;Revers coupé;3.5;9;back;10;-7.5;72;1
B;1;Speed test;10;3;top;-50;10;90;3
C;1;Spin cap;0;10;top;100;-10;30;1
Basic;1;Push(B) (Lvl 2);2;3;back;50;-5;42;1
Combined;1;Loop(B) Drive(B) (Lvl 3);2.5;3;back;50;-5;36;1
Combined;2;Loop(B) Drive(B) (Lvl 3);8;4;top;20;6.5;80;2
`;

describe('CSV import', () => {
  it('produces the same robot bytes as the original importer', () => {
    legacyState.importCustomDrills(SAMPLE);
    const { lib, added, replaced } = importCsv(buildLibrary([], null), SAMPLE);
    expect(added).toBe(3);
    expect(replaced).toBe(2);

    const legacyBytes = (key: string, level: number) =>
      (legacyState.currentDrills[key][level] as number[][][]).map((step) =>
        step.map((b) => toHex(legacyBt.packBall(...b.slice(0, 6)))),
      );
    const newBytes = (id: string, levelIndex: number) =>
      lib.drills[id]!.levels[levelIndex]!.map((step) =>
        step.variants.map((v) => toHex(encodeBall(ballToWire(v)))),
      );

    const customKeys: Record<string, string> = {};
    for (const cat of ['custom-a', 'custom-b', 'custom-c']) {
      for (const d of legacyState.userCustomDrills[cat]) customKeys[d.name] = d.key;
    }
    for (const folderId of ['custom-a', 'custom-b', 'custom-c']) {
      for (const id of lib.folders.find((f) => f.id === folderId)!.drillIds) {
        const d = lib.drills[id]!;
        expect(newBytes(id, 0), d.name).toEqual(legacyBytes(customKeys[d.name]!, 1));
      }
    }
    expect(newBytes('push(b)', 1)).toEqual(legacyBytes('push(b)', 2));
    expect(newBytes('loop(b)-drive(b)', 2)).toEqual(legacyBytes('loop(b)-drive(b)', 3));
    // Untouched levels stay factory.
    expect(newBytes('push(b)', 0)).toEqual(legacyBytes('push(b)', 1));
  });

  it('keeps accents and spaces in names (the original refused them)', () => {
    const { lib } = importCsv(buildLibrary([], null), SAMPLE);
    const names = lib.folders.find((f) => f.id === 'custom-a')!.drillIds.map((id) => lib.drills[id]!.name);
    expect(names).toEqual(['Revers coupé']);
  });

  it('round-trips through export and import, including scatter, inactive balls and shuffle', () => {
    let { lib } = importCsv(buildLibrary([], null), SAMPLE);
    const id = lib.folders.find((f) => f.id === 'custom-a')!.drillIds[0]!;
    const d = lib.drills[id]!;
    lib = {
      ...lib,
      drills: {
        ...lib.drills,
        [id]: {
          ...d,
          shuffle: true,
          levels: [
            [
              { ...d.levels[0]![0]!, scatter: 2.5 },
              { ...d.levels[0]![1]!, active: false },
            ],
          ],
        },
      },
    };
    const csv = exportCsv(lib);
    const again = importCsv(buildLibrary([], null), csv).lib;
    const id2 = again.folders.find((f) => f.id === 'custom-a')!.drillIds[0]!;
    expect(again.drills[id2]!.levels).toEqual(lib.drills[id]!.levels);
    expect(again.drills[id2]!.shuffle).toBe(true);
    // Factory drills come back with all three levels.
    expect(again.drills['push(b)']!.levels).toEqual(
      lib.drills['push(b)']!.levels.map((l) =>
        l.map((s) => ({ ...s, variants: s.variants.map(({ exact, ...v }) => (void exact, v)) })),
      ),
    );
  });

  it('reads the oldest raw format and keeps its exact values', () => {
    const old = `Set;Ball;Name;Top;Bottom;Height;Drop;Freq;Reps
A;1;push 1;1000;1000;-40;6;0;1
A;2;push 1;3545;2177;0;6;33;1
`;
    const { lib } = importCsv(buildLibrary([], null), old);
    const id = lib.folders.find((f) => f.id === 'custom-a')!.drillIds[0]!;
    const bytes = lib.drills[id]!.levels[0]!.map((s) => toHex(encodeBall(ballToWire(s.variants[0]!))));
    expect(bytes).toEqual([
      toHex(legacyBt.packBall(1000, 1000, -40, 6, 0, 1)),
      toHex(legacyBt.packBall(3545, 2177, 0, 6, 33, 1)),
    ]);
  });

  it('skips broken lines instead of failing', () => {
    const { skippedLines, added } = importCsv(
      buildLibrary([], null),
      'Set;Ball;Name\nA;x;broken\nA;1;ok;5;2;top;50;0;60;1\n',
    );
    expect(added).toBe(1);
    expect(skippedLines).toBe(1);
  });

  it('exports a CSV the original app imports with identical robot bytes', () => {
    const { lib } = importCsv(buildLibrary([], null), SAMPLE);
    legacyState.importCustomDrills(exportCsv(lib));
    for (const folderId of ['custom-a', 'custom-b', 'custom-c']) {
      const legacyList = legacyState.userCustomDrills[folderId] as { name: string; key: string }[];
      const ids = lib.folders.find((f) => f.id === folderId)!.drillIds;
      expect(legacyList.map((d) => d.name)).toEqual(ids.map((id) => lib.drills[id]!.name));
      ids.forEach((id, i) => {
        const legacySteps = legacyState.currentDrills[legacyList[i]!.key][1] as number[][][];
        const mine = lib.drills[id]!.levels[0]!;
        expect(legacySteps.map((st) => st.map((b) => toHex(legacyBt.packBall(...b.slice(0, 6)))))).toEqual(
          mine.map((st) => st.variants.map((v) => toHex(encodeBall(ballToWire(v))))),
        );
      });
    }
  });
});
