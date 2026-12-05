import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DayNote, HistoryEntry } from '../domain/history';
import type { Program } from '../domain/program';
import { defaultSettings, type Settings } from '../domain/settings';
import type { Drill, Folder } from '../domain/types';
import {
  dayNotesSchema,
  drillSchema,
  folderSchema,
  historyEntrySchema,
  programSchema,
  settingsSchema,
} from './schemas';

/**
 * Local storage, one store per kind of data so a change never rewrites everything:
 * a thrown ball only appends one history record.
 */
interface NovaDB extends DBSchema {
  kv: { key: string; value: unknown };
  drills: { key: string; value: Drill };
  history: { key: string; value: HistoryEntry; indexes: { startedAt: string } };
}

const DB_NAME = 'nova';
const DB_VERSION = 1;

export interface StoredData {
  settings: Settings;
  drills: Drill[];
  folders: Folder[] | null;
  programs: Program[];
  notes: Record<string, DayNote>;
  history: HistoryEntry[];
}

export class Storage {
  private constructor(private readonly db: IDBPDatabase<NovaDB>) {}

  static async open(name = DB_NAME): Promise<Storage> {
    const db = await openDB<NovaDB>(name, DB_VERSION, {
      upgrade(db) {
        db.createObjectStore('kv');
        db.createObjectStore('drills', { keyPath: 'id' });
        const history = db.createObjectStore('history', { keyPath: 'id' });
        history.createIndex('startedAt', 'startedAt');
      },
    });
    return new Storage(db);
  }

  /** Loads everything; invalid records are skipped rather than breaking the app. */
  async load(): Promise<StoredData> {
    const [rawSettings, rawFolders, rawDrills, rawHistory, rawPrograms, rawNotes] = await Promise.all([
      this.db.get('kv', 'settings'),
      this.db.get('kv', 'folders'),
      this.db.getAll('drills'),
      this.db.getAllFromIndex('history', 'startedAt'),
      this.db.get('kv', 'programs'),
      this.db.get('kv', 'notes'),
    ]);
    const notes = dayNotesSchema.safeParse(rawNotes ?? {});
    const settings = settingsSchema.partial().safeParse(rawSettings ?? {});
    const folders = rawFolders ? folderSchema.array().safeParse(rawFolders) : null;
    return {
      settings: { ...defaultSettings(), ...(settings.success ? settings.data : {}) },
      folders: folders?.success ? folders.data : null,
      drills: rawDrills.filter((d) => drillSchema.safeParse(d).success),
      history: rawHistory.filter((h) => historyEntrySchema.safeParse(h).success),
      programs: Array.isArray(rawPrograms)
        ? rawPrograms.filter((p) => programSchema.safeParse(p).success)
        : [],
      notes: notes.success ? notes.data : {},
    };
  }

  saveSettings(settings: Settings) {
    return this.db.put('kv', settings, 'settings');
  }

  savePrograms(programs: Program[]) {
    return this.db.put('kv', programs, 'programs');
  }

  saveNotes(notes: Record<string, DayNote>) {
    return this.db.put('kv', notes, 'notes');
  }

  saveFolders(folders: Folder[]) {
    return this.db.put('kv', folders, 'folders');
  }

  saveDrill(drill: Drill) {
    return this.db.put('drills', drill);
  }

  deleteDrill(id: string) {
    return this.db.delete('drills', id);
  }

  addHistory(entry: HistoryEntry) {
    return this.db.put('history', entry);
  }

  async replaceDrills(drills: Drill[], folders: Folder[]) {
    const tx = this.db.transaction(['drills', 'kv'], 'readwrite');
    await tx.objectStore('drills').clear();
    for (const d of drills) await tx.objectStore('drills').put(d);
    await tx.objectStore('kv').put(folders, 'folders');
    await tx.done;
  }

  async replaceHistory(entries: HistoryEntry[]) {
    const tx = this.db.transaction('history', 'readwrite');
    await tx.store.clear();
    for (const e of entries) await tx.store.put(e);
    await tx.done;
  }

  async clearAll() {
    const tx = this.db.transaction(['kv', 'drills', 'history'], 'readwrite');
    await Promise.all([
      tx.objectStore('kv').clear(),
      tx.objectStore('drills').clear(),
      tx.objectStore('history').clear(),
    ]);
    await tx.done;
  }

  close() {
    this.db.close();
  }
}

/** Asks the browser not to evict the data (no effect in the Android app, where it is never evicted). */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted()))
      await navigator.storage.persist();
  } catch {
    // Not supported: nothing to do.
  }
}
