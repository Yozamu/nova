import { describe, expect, it } from 'vitest';
import { normalizeStep } from './ball';
import { buildLibrary, deleteDrill, isModified, restoreOriginal } from './library';
import {
  installSparring,
  isSparringDrill,
  resetSparring,
  sparringDrills,
  sparringPrograms,
  SPARRING_FOLDER,
  upgradeSparring,
} from './packs';
import { MAX_NAME_LENGTH, NO_VARY } from './types';

describe('sparring pack', () => {
  it('stays inside the editor limits', () => {
    for (const lang of ['fr', 'en'] as const) {
      for (const d of sparringDrills(lang)) {
        expect(d.name.length).toBeLessThanOrEqual(MAX_NAME_LENGTH);
        for (const level of d.levels) for (const s of level) expect(normalizeStep(s)).toEqual(s);
      }
    }
  });

  it('programs only use drills of the pack', () => {
    const ids = new Set(sparringDrills('fr').map((d) => d.id));
    for (const p of sparringPrograms('fr')) for (const it of p.items) expect(ids.has(it.drillId)).toBe(true);
  });

  it('installs in its own folder, after the others, and only once', () => {
    const lib = buildLibrary([], null);
    const first = installSparring(lib, [], 'fr');
    const folder = first.lib.folders.at(-1)!;
    expect(folder.id).toBe(SPARRING_FOLDER.id);
    expect(folder.drillIds).toHaveLength(sparringDrills('fr').length);
    expect(first.lib.folders.slice(0, -1)).toEqual(lib.folders);
    expect(first.programs).toHaveLength(sparringPrograms('fr').length);

    const again = installSparring(first.lib, first.programs, 'fr');
    expect(again.added).toBe(0);
    expect(again.lib).toBe(first.lib);
  });

  it('puts back only what was deleted, keeping edited drills', () => {
    const { lib, programs } = installSparring(buildLibrary([], null), [], 'fr');
    const [a, b] = lib.folders.at(-1)!.drillIds;
    const edited = { ...lib, drills: { ...lib.drills, [a!]: { ...lib.drills[a!]!, name: 'Mine' } } };
    const res = installSparring(deleteDrill(edited, b!), programs.slice(1), 'en');
    expect(res.added).toBe(2);
    expect(res.lib.drills[a!]!.name).toBe('Mine');
    expect(res.lib.folders.at(-1)!.drillIds).toContain(b);
    expect(res.programs).toHaveLength(programs.length);
  });

  it('stays close to the factory drills, so balls land on the table', () => {
    // Factory: speed 2-3, spin up to 5, height 50, drop ±5, 36-72 balls/min.
    for (const d of sparringDrills('en')) {
      for (const s of d.levels[0]!) {
        const v = s.vary ?? NO_VARY;
        for (const b of s.variants) {
          const where = `${d.name}: ${JSON.stringify(b)}`;
          expect(b.speed + v.speed, where).toBeLessThanOrEqual(3.5);
          expect(b.speed - v.speed, where).toBeGreaterThanOrEqual(1.5);
          expect(b.spin + v.spin, where).toBeLessThanOrEqual(5);
          expect(b.height - v.height, where).toBeGreaterThanOrEqual(45);
          expect(b.height + v.height, where).toBeLessThanOrEqual(60);
          expect(Math.abs(b.drop) + s.scatter, where).toBeLessThanOrEqual(7);
          expect(b.bpm + v.bpm, where).toBeLessThanOrEqual(62);
        }
      }
    }
  });

  it('resets edited and deleted drills and programs, with the original as reference', () => {
    const { lib, programs } = installSparring(buildLibrary([], null), [], 'fr');
    const [a, b] = lib.folders.at(-1)!.drillIds;
    expect(isSparringDrill(a!)).toBe(true);
    expect(isModified(lib.drills[a!]!)).toBe(false);
    const edited = structuredClone(lib.drills[a!]!);
    edited.levels[0]![0]!.variants[0]!.speed = 8;
    expect(isModified(edited)).toBe(true);
    const broken = deleteDrill({ ...lib, drills: { ...lib.drills, [a!]: edited } }, b!);
    expect(isModified(broken.drills[a!]!)).toBe(true);
    expect(restoreOriginal(broken, a!, 'fr').drills[a!]!.levels).toEqual(lib.drills[a!]!.levels);

    const prog = structuredClone(programs);
    prog[0]!.items[0]!.reps = 99;
    const res = resetSparring(broken, prog.slice(0, -1), 'fr');
    expect(res.changed).toBe(4); // edited drill, deleted drill, edited program, deleted program
    expect(res.lib.drills[a!]!.levels).toEqual(lib.drills[a!]!.levels);
    expect(res.lib.drills[b!]).toBeDefined();
    expect(res.programs.map((p) => p.items)).toEqual(programs.map((p) => p.items));
    expect(resetSparring(res.lib, res.programs, 'en').changed).toBe(0);
  });

  it('upgrades an older install, keeping names and deleted drills deleted', () => {
    const { lib } = installSparring(buildLibrary([], null), [], 'fr');
    const [a, b] = lib.folders.at(-1)!.drillIds;
    const old = structuredClone(lib.drills[a!]!);
    old.name = 'Mon pousseur';
    old.levels[0]![0]!.variants[0]!.height = 85;
    const res = upgradeSparring(deleteDrill({ ...lib, drills: { ...lib.drills, [a!]: old } }, b!), 'fr');
    expect(res.changed).toBe(1);
    expect(res.lib.drills[a!]!.name).toBe('Mon pousseur');
    expect(res.lib.drills[a!]!.levels).toEqual(lib.drills[a!]!.levels);
    expect(res.lib.drills[b!]).toBeUndefined();
  });
});
