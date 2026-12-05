import { addFolder, cleanName, createDrill, saveDrill, type Library } from './library';
import { newId } from './history';
import type { Program } from './program';
import type { SharedDrill, SharePayload } from './share';

export interface SharedImport {
  lib: Library;
  programs: Program[];
  /** Folder to show after the import. */
  folderId: string | null;
  programId: string | null;
  name: string;
}

function addDrill(lib: Library, folderId: string, d: SharedDrill): { lib: Library; id: string } {
  const created = createDrill(lib, folderId, cleanName(d.name) ?? 'Drill', d.levels[0], d.shuffle);
  // Shared drills keep all their levels.
  return {
    lib: saveDrill(created.lib, { ...created.lib.drills[created.id]!, levels: d.levels }),
    id: created.id,
  };
}

function uniqueFolderName(lib: Library, name: string): string {
  const base = cleanName(name) ?? 'Import';
  let candidate = base;
  for (let i = 2; lib.folders.some((f) => f.name === candidate); i++)
    candidate = cleanName(`${base} (${i})`) ?? base;
  return candidate;
}

/**
 * Adds shared content to the library: a drill goes to the chosen folder, a folder becomes a new folder,
 * a program gets its own folder for the drills it carries (factory drills are referenced).
 */
export function importShared(
  lib: Library,
  programs: Program[],
  payload: SharePayload,
  targetFolderId: string,
): SharedImport {
  if (payload.kind === 'drill') {
    const r = addDrill(lib, targetFolderId, payload.drill);
    return { lib: r.lib, programs, folderId: targetFolderId, programId: null, name: payload.drill.name };
  }
  if (payload.kind === 'folder') {
    const f = addFolder(lib, uniqueFolderName(lib, payload.name));
    let next = f.lib;
    for (const d of payload.drills) next = addDrill(next, f.id, d).lib;
    return { lib: next, programs, folderId: f.id, programId: null, name: payload.name };
  }
  let next = lib;
  let folderId: string | null = null;
  const items: Program['items'] = [];
  for (const it of payload.items) {
    let drillId: string;
    if (it.factoryId) {
      if (!next.drills[it.factoryId]) continue;
      drillId = it.factoryId;
    } else {
      if (!folderId) {
        const f = addFolder(next, uniqueFolderName(next, payload.name));
        next = f.lib;
        folderId = f.id;
      }
      const r = addDrill(next, folderId, it.drill!);
      next = r.lib;
      drillId = r.id;
    }
    const { level, mode, reps, timeSeconds, pauseSeconds, restSeconds } = it;
    items.push({ id: newId(), drillId, level, mode, reps, timeSeconds, pauseSeconds, restSeconds });
  }
  const program: Program = {
    id: newId(),
    name: cleanName(payload.name) ?? 'Programme',
    items,
    updatedAt: new Date().toISOString(),
  };
  return { lib: next, programs: [...programs, program], folderId, programId: program.id, name: payload.name };
}
