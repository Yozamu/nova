import type { HistoryEntry } from '../../domain/history';
import type { Library } from '../../domain/library';

export const FAVORITES_ID = '__favorites';
export const RECENTS_ID = '__recents';

/** Drill ids shown for the active folder, including the virtual "favorites" and "recent" folders. */
export function drillIdsFor(
  folderId: string,
  lib: Library,
  favorites: string[],
  history: HistoryEntry[],
): string[] {
  if (folderId === FAVORITES_ID) return favorites.filter((id) => lib.drills[id]);
  if (folderId === RECENTS_ID) {
    const seen = new Set<string>();
    for (let i = history.length - 1; i >= 0 && seen.size < 10; i--) {
      const id = history[i]!.drillId;
      if (lib.drills[id]) seen.add(id);
    }
    return [...seen];
  }
  return (lib.folders.find((f) => f.id === folderId) ?? lib.folders[0])?.drillIds ?? [];
}

export const isVirtual = (id: string) => id === FAVORITES_ID || id === RECENTS_ID;
