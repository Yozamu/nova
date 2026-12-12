import { describe, expect, it } from 'vitest';
import { Storage } from './db';
import { BackupError, createBackup, parseBackup } from './backup';
import {
  buildLibrary,
  createDrill,
  deleteDrill,
  moveDrill,
  addFolder,
  saveDrill,
  storedDrills,
  updateDrillSteps,
} from '../domain/library';
import { defaultSettings } from '../domain/settings';
import type { HistoryEntry } from '../domain/history';
import { newStep } from '../domain/ball';

const entry = (id: string, startedAt: string): HistoryEntry => ({
  id,
  drillId: 'push(b)',
  drillName: 'Push(B)',
  level: 1,
  mode: 'reps',
  startedAt,
  endedAt: startedAt,
  activeSeconds: 30,
  balls: 10,
  passes: 10,
  endReason: 'completed',
});

describe('Storage (IndexedDB)', () => {
  it('starts with defaults and keeps what is saved', async () => {
    const name = 'test-' + Math.random();
    let s = await Storage.open(name);
    const empty = await s.load();
    expect(empty.settings).toEqual(defaultSettings());
    expect(empty.drills).toEqual([]);
    expect(empty.folders).toBeNull();

    const { lib, id } = createDrill(buildLibrary([], null), 'custom-a', 'Mon exo');
    await s.saveDrill(lib.drills[id]!);
    await s.saveFolders(lib.folders);
    await s.saveSettings({ ...defaultSettings(), reps: 25, theme: 'night' });
    await s.addHistory(entry('h2', '2026-12-02T10:00:00Z'));
    await s.addHistory(entry('h1', '2026-12-01T10:00:00Z'));
    s.close();

    s = await Storage.open(name);
    const data = await s.load();
    expect(data.settings.reps).toBe(25);
    expect(data.settings.theme).toBe('night');
    expect(data.drills.map((d) => d.name)).toEqual(['Mon exo']);
    expect(
      buildLibrary(data.drills, data.folders).folders.find((f) => f.id === 'custom-a')!.drillIds,
    ).toEqual([id]);
    expect(data.history.map((h) => h.id)).toEqual(['h1', 'h2']);
  });

  it('skips corrupted records instead of failing', async () => {
    const s = await Storage.open('test-' + Math.random());
    await s.saveDrill({ id: 'bad' } as never);
    expect((await s.load()).drills).toEqual([]);
  });
});

describe('library', () => {
  it('saving an untouched factory drill keeps it identical to the factory version', () => {
    let lib = buildLibrary([], null);
    for (const d of Object.values(lib.drills)) lib = saveDrill(lib, d);
    expect(storedDrills(lib)).toEqual([]);
  });

  it('only stores custom drills and edited factory drills', () => {
    let lib = buildLibrary([], null);
    expect(storedDrills(lib)).toEqual([]);
    lib = updateDrillSteps(lib, 'push(b)', 0, [newStep()], false);
    const created = createDrill(lib, 'custom-a', 'X');
    expect(
      storedDrills(created.lib)
        .map((d) => d.id)
        .sort(),
    ).toEqual([created.id, 'push(b)'].sort());
  });

  it('repairs folders: missing factory drills come back, deleted drills disappear', () => {
    const lib = buildLibrary([], null);
    const broken = lib.folders.map((f) => (f.id === 'basic' ? { ...f, drillIds: ['push(b)', 'ghost'] } : f));
    const repaired = buildLibrary([], broken);
    const basic = repaired.folders.find((f) => f.id === 'basic')!.drillIds;
    expect(basic[0]).toBe('push(b)');
    expect(basic).not.toContain('ghost');
    expect(basic).toHaveLength(6);
  });

  it('moves and deletes drills', () => {
    const created = createDrill(buildLibrary([], null), 'custom-a', 'X');
    const id = created.id;
    const other = addFolder(created.lib, 'Autre');
    let lib = other.lib;
    lib = moveDrill(lib, id, other.id, 0);
    expect(lib.folders.find((f) => f.id === 'custom-a')!.drillIds).toEqual([]);
    expect(lib.folders.find((f) => f.id === other.id)!.drillIds).toEqual([id]);
    lib = deleteDrill(lib, id);
    expect(lib.drills[id]).toBeUndefined();
  });
});

describe('backup file', () => {
  it('round-trips every section', () => {
    const lib = createDrill(buildLibrary([], null), 'custom-a', 'Exo').lib;
    const data = {
      settings: { ...defaultSettings(), reps: 12 },
      drills: { drills: storedDrills(lib), folders: lib.folders },
      history: [entry('h1', '2026-12-01T10:00:00Z')],
    };
    expect(parseBackup(createBackup(data, '3.0.0'))).toEqual(data);
  });

  it('allows partial exports', () => {
    const parsed = parseBackup(createBackup({ history: [entry('h1', '2026-12-01T10:00:00Z')] }, '3.0.0'));
    expect(parsed.history).toHaveLength(1);
    expect(parsed.drills).toBeUndefined();
    expect(parsed.settings).toBeUndefined();
  });

  it('fills settings added after the file was made', () => {
    const text = JSON.stringify({
      format: 'nova-backup',
      sections: { settings: { v: 1, data: { reps: 7 } } },
    });
    expect(parseBackup(text).settings).toEqual({ ...defaultSettings(), reps: 7 });
  });

  it('drops unknown quick sliders without losing the other settings', () => {
    const text = JSON.stringify({
      format: 'nova-backup',
      sections: { settings: { v: 1, data: { reps: 7, quickSliders: ['bpm', 'future', 'pause'] } } },
    });
    expect(parseBackup(text).settings).toEqual({
      ...defaultSettings(),
      reps: 7,
      quickSliders: ['bpm', 'pause'],
    });
  });

  it('rejects foreign, broken or newer files with a reason', () => {
    const reason = (text: string) => {
      try {
        parseBackup(text);
        return 'ok';
      } catch (e) {
        return e instanceof BackupError ? e.message : 'other';
      }
    };
    expect(reason('nope')).toBe('not-json');
    expect(reason('{"a":1}')).toBe('not-a-backup');
    expect(
      reason(JSON.stringify({ format: 'nova-backup', sections: { history: { v: 99, data: [] } } })),
    ).toBe('newer-version');
    expect(
      reason(JSON.stringify({ format: 'nova-backup', sections: { history: { v: 1, data: [{ id: 1 }] } } })),
    ).toBe('invalid-history');
    expect(reason(JSON.stringify({ format: 'nova-backup', sections: {} }))).toBe('empty');
  });
});
