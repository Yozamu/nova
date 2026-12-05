import { describe, expect, it } from 'vitest';
import { normalizeStep } from './ball';
import { buildLibrary, deleteDrill } from './library';
import { installSparring, sparringDrills, sparringPrograms, SPARRING_FOLDER } from './packs';
import { MAX_NAME_LENGTH } from './types';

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
});
