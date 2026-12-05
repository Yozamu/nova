import { createBackup, parseBackup, BackupError, type BackupData } from '../storage/backup';
import { exportCsv, importCsv } from '../domain/csv';
import { buildLibrary, storedDrills, type Library } from '../domain/library';
import { historyCsv, localDay } from '../domain/history';
import type { Translate } from '../i18n';
import { pickTextFile, saveTextFile } from '../platform';
import { chooseDialog, confirmDialog } from '../ui/dialogs';
import {
  commitLib,
  replaceHistory,
  replaceLibrary,
  replaceNotes,
  replacePrograms,
  toast,
  updateSettings,
  useApp,
} from './store';
import { APP_VERSION } from './version';

const stamp = () => localDay(new Date().toISOString());

export async function exportCsvFile() {
  await saveTextFile(`nova_drills_${stamp()}.csv`, exportCsv(useApp.getState().lib), 'text/csv');
}

export async function exportHistoryCsv() {
  await saveTextFile(`nova_history_${stamp()}.csv`, historyCsv(useApp.getState().history), 'text/csv');
}

export async function exportBackup(kind: 'full' | 'drills') {
  const { lib, settings, history, programs, notes } = useApp.getState();
  const data: BackupData =
    kind === 'full'
      ? { settings, drills: { drills: storedDrills(lib), folders: lib.folders }, history, programs, notes }
      : { drills: { drills: storedDrills(lib), folders: lib.folders }, programs };
  const name = kind === 'full' ? `nova_backup_${stamp()}.json` : `nova_drills_${stamp()}.json`;
  await saveTextFile(name, createBackup(data, APP_VERSION), 'application/json');
}

/** One entry point for every file: CSV drills or JSON backup. */
export async function importFile(t: Translate) {
  const file = await pickTextFile('.csv,.json,text/csv,application/json');
  if (file) await importText(file.name, file.text, t);
}

/** Imports a CSV of drills or a JSON backup (from the file picker or a file opened with the app). */
export async function importText(name: string, text: string, t: Translate) {
  if (name.toLowerCase().endsWith('.json') || text.trimStart().startsWith('{')) {
    await restoreBackupText(text, t);
  } else {
    const result = importCsv(useApp.getState().lib, text);
    commitLib(result.lib);
    toast(
      t('csvImported', { added: result.added, replaced: result.replaced }) +
        (result.skippedLines ? t('csvSkipped', { n: result.skippedLines }) : ''),
    );
  }
}

async function restoreBackupText(text: string, t: Translate) {
  let data: BackupData;
  try {
    data = parseBackup(text);
  } catch (e) {
    toast(t('backupError', { reason: e instanceof BackupError ? e.message : 'error' }));
    return;
  }
  const names = [
    data.settings && t('sectionSettings'),
    data.drills && t('sectionDrills'),
    data.history && t('sectionHistory'),
    data.programs && t('sectionPrograms'),
    data.notes && t('sectionNotes'),
  ].filter(Boolean);
  const mode = await chooseDialog({
    title: t('restoreChoice') + ` (${names.join(', ')})`,
    options: [
      { value: 'merge', label: t('restoreMerge') },
      { value: 'replace', label: t('restoreReplace'), danger: true },
    ],
  });
  if (!mode) return;
  if (
    mode === 'replace' &&
    !(await confirmDialog({ message: t('restoreConfirm', { sections: names.join(', ') }), danger: true }))
  )
    return;

  const state = useApp.getState();
  if (data.settings)
    updateSettings(
      mode === 'replace' ? data.settings : { ...data.settings, lastDeviceId: state.settings.lastDeviceId },
    );
  if (data.drills) {
    const incoming = buildLibrary(data.drills.drills, data.drills.folders);
    await replaceLibrary(mode === 'replace' ? incoming : mergeLibraries(state.lib, incoming));
  }
  if (data.history) {
    const byId = new Map(state.history.map((h) => [h.id, h]));
    if (mode === 'replace') byId.clear();
    for (const h of data.history) byId.set(h.id, h);
    await replaceHistory([...byId.values()]);
  }
  if (data.programs) {
    const byId = new Map((mode === 'replace' ? [] : state.programs).map((p) => [p.id, p]));
    for (const p of data.programs) byId.set(p.id, p);
    await replacePrograms([...byId.values()]);
  }
  if (data.notes) await replaceNotes(mode === 'replace' ? data.notes : { ...state.notes, ...data.notes });
  toast(t('restored'));
}

/** Incoming drills win over local ones with the same id; folders are merged by id. */
export function mergeLibraries(local: Library, incoming: Library): Library {
  const drills = { ...local.drills };
  for (const d of Object.values(incoming.drills)) {
    if (d.builtIn && !storedDrills(incoming).some((x) => x.id === d.id)) continue; // untouched factory drill
    drills[d.id] = d;
  }
  const folders = local.folders.map((f) => ({ ...f, drillIds: [...f.drillIds] }));
  for (const f of incoming.folders) {
    const target = folders.find((x) => x.id === f.id);
    if (!target) folders.push({ ...f, drillIds: [...f.drillIds] });
    else
      for (const id of f.drillIds)
        if (!folders.some((x) => x.drillIds.includes(id))) target.drillIds.push(id);
  }
  return buildLibrary(Object.values(drills), folders);
}
