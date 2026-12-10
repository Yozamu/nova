import { factoryDrill, factoryDrills, defaultFolders, FACTORY_FOLDERS, LEGACY_EMPTY_SETS } from './defaults';
import { newId } from './history';
import { newStep, normalizeStep } from './ball';
import { MAX_NAME_LENGTH, type Drill, type Folder, type Step } from './types';
import { isModifiedSparring, sparringDrill } from './packs';
import type { Language } from './settings';

/** All drills and their folders (folder order = display order). */
export interface Library {
  drills: Record<string, Drill>;
  folders: Folder[];
}

/**
 * Builds the library from stored data: factory drills, overridden by stored edits, plus custom drills.
 * Repairs folders so every drill is listed exactly once (new factory drills of a later version included).
 */
export function buildLibrary(stored: Drill[], storedFolders: Folder[] | null): Library {
  const drills: Record<string, Drill> = {};
  for (const d of factoryDrills()) drills[d.id] = d;
  for (const d of stored) drills[d.id] = d;

  let folders = (storedFolders ?? defaultFolders()).map((f) => ({ ...f, drillIds: [...f.drillIds] }));
  const seen = new Set<string>();
  for (const f of folders) {
    f.drillIds = f.drillIds.filter((id) => drills[id] && !seen.has(id) && seen.add(id));
  }
  // Earlier versions always created the empty "Custom B" and "Custom C" sets: drop them while unused.
  folders = folders.filter((f) => !(LEGACY_EMPTY_SETS[f.id] === f.name && f.drillIds.length === 0));
  for (const d of Object.values(drills)) {
    if (seen.has(d.id)) continue;
    const factoryFolder = (Object.keys(FACTORY_FOLDERS) as (keyof typeof FACTORY_FOLDERS)[]).find((k) =>
      FACTORY_FOLDERS[k].includes(d.id),
    );
    const target =
      folders.find((f) => f.id === factoryFolder) ??
      folders.find((f) => !f.builtIn) ??
      ensureCustomFolder(folders);
    target.drillIds.push(d.id);
    seen.add(d.id);
  }
  return { drills, folders };
}

function ensureCustomFolder(folders: Folder[]): Folder {
  const f: Folder = { id: 'custom-a', name: 'Custom A', builtIn: false, drillIds: [] };
  folders.push(f);
  return f;
}

export function folderOf(lib: Library, drillId: string): Folder | undefined {
  return lib.folders.find((f) => f.drillIds.includes(drillId));
}

/** Trims and validates a drill or folder name. Returns null when it cannot be used. */
export function cleanName(raw: string): string | null {
  const name = raw
    .replace(/[;\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name || name.length > MAX_NAME_LENGTH) return null;
  return name;
}

const now = () => new Date().toISOString();

export function createDrill(
  lib: Library,
  folderId: string,
  name: string,
  steps?: Step[],
  shuffle = false,
): { lib: Library; id: string } {
  const id = newId();
  const drill: Drill = {
    id,
    name,
    builtIn: false,
    shuffle,
    levels: [steps ? steps.map(normalizeStep) : [newStep()]],
    updatedAt: now(),
  };
  return {
    id,
    lib: {
      drills: { ...lib.drills, [id]: drill },
      folders: lib.folders.map((f) => (f.id === folderId ? { ...f, drillIds: [...f.drillIds, id] } : f)),
    },
  };
}

/** Saves the steps edited for one level (or the single level of a custom drill). */
export function updateDrillSteps(
  lib: Library,
  id: string,
  levelIndex: number,
  steps: Step[],
  shuffle: boolean,
): Library {
  const drill = lib.drills[id];
  if (!drill) return lib;
  const levels = drill.levels.map((l, i) => (i === levelIndex ? steps.map(normalizeStep) : l));
  return { ...lib, drills: { ...lib.drills, [id]: { ...drill, levels, shuffle, updatedAt: now() } } };
}

/** Replaces a drill after editing (steps normalized). */
export function saveDrill(lib: Library, drill: Drill): Library {
  const levels = drill.levels.map((l) => l.map(normalizeStep));
  return { ...lib, drills: { ...lib.drills, [drill.id]: { ...drill, levels, updatedAt: now() } } };
}

export function renameDrill(lib: Library, id: string, name: string): Library {
  const drill = lib.drills[id];
  if (!drill) return lib;
  return { ...lib, drills: { ...lib.drills, [id]: { ...drill, name, updatedAt: now() } } };
}

export function deleteDrill(lib: Library, id: string): Library {
  const drills = { ...lib.drills };
  delete drills[id];
  return {
    drills,
    folders: lib.folders.map((f) => ({ ...f, drillIds: f.drillIds.filter((d) => d !== id) })),
  };
}

export function isModifiedFactory(drill: Drill): boolean {
  if (!drill.builtIn) return false;
  const fresh = factoryDrill(drill.id);
  return (
    !!fresh && JSON.stringify({ ...fresh, updatedAt: '' }) !== JSON.stringify({ ...drill, updatedAt: '' })
  );
}

/** The shipped version of a drill: factory drills and drills of the Sparring pack, null for the others. */
export function originalDrill(id: string, lang: Language): Drill | null {
  return factoryDrill(id) ?? sparringDrill(id, lang);
}

/** True when a factory or pack drill differs from its shipped version (and can be restored). */
export function isModified(drill: Drill): boolean {
  return drill.builtIn ? isModifiedFactory(drill) : isModifiedSparring(drill);
}

/** Puts a factory or pack drill back to its shipped version. */
export function restoreOriginal(lib: Library, id: string, lang: Language): Library {
  const fresh = originalDrill(id, lang);
  if (!fresh || !lib.drills[id]) return lib;
  return { ...lib, drills: { ...lib.drills, [id]: fresh } };
}

/** Moves a drill to a folder at a position (also used to reorder inside a folder). */
export function moveDrill(lib: Library, id: string, toFolderId: string, index: number): Library {
  const folders = lib.folders.map((f) => ({ ...f, drillIds: f.drillIds.filter((d) => d !== id) }));
  const target = folders.find((f) => f.id === toFolderId);
  if (!target) return lib;
  const i = Math.max(0, Math.min(index, target.drillIds.length));
  target.drillIds.splice(i, 0, id);
  return { ...lib, folders };
}

export function addFolder(lib: Library, name: string): { lib: Library; id: string } {
  const id = newId();
  return { id, lib: { ...lib, folders: [...lib.folders, { id, name, builtIn: false, drillIds: [] }] } };
}

export function renameFolder(lib: Library, id: string, name: string): Library {
  return { ...lib, folders: lib.folders.map((f) => (f.id === id ? { ...f, name } : f)) };
}

/** Only empty custom folders can be deleted. */
export function deleteFolder(lib: Library, id: string): Library {
  const f = lib.folders.find((x) => x.id === id);
  if (!f || f.builtIn || f.drillIds.length > 0) return lib;
  return { ...lib, folders: lib.folders.filter((x) => x.id !== id) };
}

/** Drills that differ from the factory version or are custom: what needs to be stored. */
export function storedDrills(lib: Library): Drill[] {
  return Object.values(lib.drills).filter((d) => !d.builtIn || isModifiedFactory(d));
}
