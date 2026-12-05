import { z } from 'zod';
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
 * Backup file: one JSON document, one versioned section per kind of data. Every section is optional,
 * so the same format serves full backups and partial exports (only drills, only history…).
 *
 * To change a section's shape: bump its CURRENT version and add a migration from the previous one.
 */
export const BACKUP_FORMAT = 'nova-backup';

export interface BackupData {
  settings?: Settings;
  drills?: { drills: Drill[]; folders: Folder[] };
  history?: HistoryEntry[];
  programs?: Program[];
  notes?: Record<string, DayNote>;
}

export type SectionName = keyof BackupData;

const CURRENT = { settings: 1, drills: 1, history: 1, programs: 1, notes: 1 } as const satisfies Record<
  SectionName,
  number
>;

/** Migrations per section: MIGRATIONS.drills[1] turns version 1 data into version 2, and so on. */
const MIGRATIONS: { [K in SectionName]: Record<number, (data: unknown) => unknown> } = {
  settings: {},
  drills: {},
  history: {},
  programs: {},
  notes: {},
};

const SCHEMAS = {
  // Settings are merged over the defaults, so older files without newer fields still load.
  settings: settingsSchema.partial(),
  drills: z.object({ drills: z.array(drillSchema), folders: z.array(folderSchema) }),
  history: z.array(historyEntrySchema),
  programs: z.array(programSchema),
  notes: dayNotesSchema,
};

const envelopeSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  app: z.string().optional(),
  exportedAt: z.string().optional(),
  sections: z.record(z.string(), z.object({ v: z.number().int().positive(), data: z.unknown() })),
});

export function createBackup(data: BackupData, appVersion: string): string {
  const sections: Record<string, { v: number; data: unknown }> = {};
  for (const key of Object.keys(CURRENT) as SectionName[]) {
    if (data[key] !== undefined) sections[key] = { v: CURRENT[key], data: data[key] };
  }
  return JSON.stringify(
    { format: BACKUP_FORMAT, app: appVersion, exportedAt: new Date().toISOString(), sections },
    null,
    1,
  );
}

export class BackupError extends Error {}

export function parseBackup(text: string): BackupData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  const env = envelopeSchema.safeParse(raw);
  if (!env.success) throw new BackupError('not-a-backup');

  const out: BackupData = {};
  for (const key of Object.keys(CURRENT) as SectionName[]) {
    const section = env.data.sections[key];
    if (!section) continue;
    if (section.v > CURRENT[key]) throw new BackupError('newer-version');
    let data = section.data;
    for (let v = section.v; v < CURRENT[key]; v++) {
      const migrate = MIGRATIONS[key][v];
      if (!migrate) throw new BackupError('no-migration');
      data = migrate(data);
    }
    const parsed = SCHEMAS[key].safeParse(data);
    if (!parsed.success) throw new BackupError(`invalid-${key}`);
    if (key === 'settings') out.settings = { ...defaultSettings(), ...(parsed.data as Partial<Settings>) };
    else if (key === 'drills') out.drills = parsed.data as BackupData['drills'];
    else if (key === 'history') out.history = parsed.data as HistoryEntry[];
    else if (key === 'programs') out.programs = parsed.data as Program[];
    else out.notes = parsed.data as Record<string, DayNote>;
  }
  if (Object.keys(out).length === 0) throw new BackupError('empty');
  return out;
}
