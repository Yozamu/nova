import {
  commitLib,
  commitLibWithUndo,
  openEditor,
  playDrill,
  toast,
  toggleFavorite,
  updateSettings,
  useApp,
} from '../../app/store';
import { openScreen, setReordering } from '../../app/nav';
import {
  addFolder,
  cleanName,
  createDrill,
  deleteDrill,
  deleteFolder,
  folderOf,
  isModifiedFactory,
  moveDrill,
  renameFolder,
  restoreFactoryDrill,
} from '../../domain/library';
import { displayName } from '../../domain/names';
import type { Translate } from '../../i18n';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import { openShare } from '../share/shareState';
import { stepsForLevel } from '../../domain/ball';
import { isVirtual } from './virtualFolders';
import { folderDisplayName } from './folderName';

export const nameValidator = (t: Translate) => (v: string) => (cleanName(v) ? null : t('invalidName'));

export async function createDrillFlow(folderId: string, t: Translate) {
  const name = await promptDialog({ title: t('newDrillName'), validate: nameValidator(t) });
  if (!name) return;
  const { lib, id } = createDrill(useApp.getState().lib, folderId, cleanName(name)!);
  commitLib(lib);
  openEditor(id);
}

/** Action sheet of a drill: play, edit, favorite, share, duplicate, move, restore/delete. */
export async function drillActions(drillId: string, t: Translate) {
  const { lib, settings } = useApp.getState();
  const drill = lib.drills[drillId];
  if (!drill) return;
  const custom = !drill.builtIn;
  const favorite = settings.favoriteIds.includes(drillId);
  const name = displayName(drill, settings.language);
  const options = [
    { value: 'play', label: t('play') },
    { value: 'edit', label: t('edit') },
    { value: 'favorite', label: favorite ? t('removeFavorite') : t('addFavorite') },
    { value: 'share', label: t('share') },
    { value: 'duplicate', label: t('duplicate') },
    ...(custom ? [{ value: 'move', label: t('moveTo') }] : []),
    ...(isModifiedFactory(drill) ? [{ value: 'restore', label: t('restoreFactory'), danger: true }] : []),
    ...(custom ? [{ value: 'delete', label: t('delete'), danger: true }] : []),
  ];
  const choice = await chooseDialog({ title: name, options });

  switch (choice) {
    case 'play':
      return playDrill(drillId);
    case 'edit':
      return openEditor(drillId);
    case 'favorite':
      toggleFavorite(drillId);
      return toast(favorite ? t('favoriteRemoved') : t('favoriteAdded'));
    case 'share':
      return openShare({ kind: 'drill', id: drillId });
    case 'duplicate': {
      const target = custom ? folderOf(lib, drillId) : lib.folders.find((f) => !f.builtIn);
      if (!target) return;
      const steps = stepsForLevel(drill, settings.level);
      const copyName = cleanName(`${name} ${t('copySuffix')}`) ?? name;
      commitLib(createDrill(lib, target.id, copyName, steps, drill.shuffle).lib);
      toast(t('savedTo', { folder: folderDisplayName(target, t) }));
      return;
    }
    case 'move': {
      const current = folderOf(lib, drillId);
      const to = await chooseDialog({
        title: t('moveTo'),
        options: lib.folders
          .filter((f) => !f.builtIn && f.id !== current?.id)
          .map((f) => ({ value: f.id, label: folderDisplayName(f, t) })),
      });
      if (!to) return;
      const target = lib.folders.find((f) => f.id === to)!;
      commitLib(moveDrill(lib, drillId, to, target.drillIds.length));
      toast(t('savedTo', { folder: folderDisplayName(target, t) }));
      return;
    }
    case 'restore':
      return commitLibWithUndo(restoreFactoryDrill(lib, drillId), t('restoredFactory', { name }));
    case 'delete':
      return commitLibWithUndo(deleteDrill(lib, drillId), t('deleted', { name }));
  }
}

/** Actions of the active folder: new drill, reorder, share, rename, delete, new folder. */
export async function folderActions(t: Translate) {
  const { lib, settings } = useApp.getState();
  const folder = lib.folders.find((f) => f.id === settings.activeFolderId);
  const virtual = isVirtual(settings.activeFolderId);
  const options = [
    ...(folder && !folder.builtIn ? [{ value: 'new', label: t('newDrill') }] : []),
    ...(!virtual && folder && folder.drillIds.length > 1 ? [{ value: 'reorder', label: t('reorder') }] : []),
    ...(folder && !folder.builtIn && folder.drillIds.length
      ? [{ value: 'share', label: t('shareFolder') }]
      : []),
    ...(folder && !folder.builtIn ? [{ value: 'rename', label: t('renameFolder') }] : []),
    { value: 'newFolder', label: t('newFolder') },
    { value: 'programs', label: t('programs') },
    ...(folder && !folder.builtIn ? [{ value: 'delete', label: t('deleteFolder'), danger: true }] : []),
  ];
  const choice = await chooseDialog({ title: folder ? folderDisplayName(folder, t) : t('folders'), options });
  const validate = (v: string) => (cleanName(v) ? null : t('invalidName'));
  switch (choice) {
    case 'new':
      return createDrillFlow(folder!.id, t);
    case 'reorder':
      return setReordering(true);
    case 'share':
      return openShare({ kind: 'folder', id: folder!.id });
    case 'rename': {
      const name = await promptDialog({
        title: t('folderName'),
        initial: folderDisplayName(folder!, t),
        validate,
      });
      if (name) commitLib(renameFolder(useApp.getState().lib, folder!.id, cleanName(name)!));
      return;
    }
    case 'newFolder': {
      const name = await promptDialog({ title: t('newFolder'), validate });
      if (!name) return;
      const res = addFolder(useApp.getState().lib, cleanName(name)!);
      commitLib(res.lib);
      updateSettings({ activeFolderId: res.id });
      return;
    }
    case 'programs':
      return openScreen('programs');
    case 'delete': {
      if (folder!.drillIds.length) {
        const ok = await confirmDialog({
          message: t('deleteFolderWithDrills', {
            name: folderDisplayName(folder!, t),
            n: folder!.drillIds.length,
          }),
          danger: true,
          confirmLabel: t('delete'),
        });
        if (!ok) return;
      }
      let next = useApp.getState().lib;
      for (const id of folder!.drillIds) next = deleteDrill(next, id);
      next = deleteFolder(next, folder!.id);
      updateSettings({ activeFolderId: 'basic' });
      commitLibWithUndo(next, t('deleted', { name: folderDisplayName(folder!, t) }));
      return;
    }
  }
}
