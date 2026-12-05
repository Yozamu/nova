import { commitLib, openEditor, playDrill, toast, useApp } from '../../app/store';
import {
  cleanName,
  createDrill,
  deleteDrill,
  folderOf,
  isModifiedFactory,
  moveDrill,
  restoreFactoryDrill,
} from '../../domain/library';
import type { Translate } from '../../i18n';
import { chooseDialog, confirmDialog, promptDialog } from '../../ui/dialogs';
import { openShare } from '../share/shareState';
import { stepsForLevel } from '../../domain/ball';

export const nameValidator = (t: Translate) => (v: string) => (cleanName(v) ? null : t('invalidName'));

export async function createDrillFlow(folderId: string, t: Translate) {
  const name = await promptDialog({ title: t('newDrillName'), validate: nameValidator(t) });
  if (!name) return;
  const { lib, id } = createDrill(useApp.getState().lib, folderId, cleanName(name)!);
  commitLib(lib);
  openEditor(id);
}

/** Action sheet of a drill: play, edit, share, duplicate, move, restore/delete. */
export async function drillActions(drillId: string, t: Translate) {
  const { lib, settings } = useApp.getState();
  const drill = lib.drills[drillId];
  if (!drill) return;
  const custom = !drill.builtIn;
  const options = [
    { value: 'play', label: t('play') },
    { value: 'edit', label: t('edit') },
    { value: 'share', label: t('share') },
    { value: 'duplicate', label: t('duplicate') },
    ...(custom ? [{ value: 'move', label: t('moveTo') }] : []),
    ...(isModifiedFactory(drill) ? [{ value: 'restore', label: t('restoreFactory'), danger: true }] : []),
    ...(custom ? [{ value: 'delete', label: t('delete'), danger: true }] : []),
  ];
  const choice = await chooseDialog({ title: drill.name, options });

  switch (choice) {
    case 'play':
      return playDrill(drillId);
    case 'edit':
      return openEditor(drillId);
    case 'share':
      return openShare(drillId);
    case 'duplicate': {
      const target = custom ? folderOf(lib, drillId) : lib.folders.find((f) => !f.builtIn);
      if (!target) return;
      const steps = stepsForLevel(drill, settings.level);
      const name = cleanName(`${drill.name} ${t('copySuffix')}`) ?? drill.name;
      const created = createDrill(lib, target.id, name, steps, drill.shuffle);
      commitLib(created.lib);
      toast(t('savedTo', { folder: target.name }));
      return;
    }
    case 'move': {
      const current = folderOf(lib, drillId);
      const to = await chooseDialog({
        title: t('moveTo'),
        options: lib.folders
          .filter((f) => !f.builtIn && f.id !== current?.id)
          .map((f) => ({ value: f.id, label: f.name })),
      });
      if (!to) return;
      const target = lib.folders.find((f) => f.id === to)!;
      commitLib(moveDrill(lib, drillId, to, target.drillIds.length));
      toast(t('savedTo', { folder: target.name }));
      return;
    }
    case 'restore':
      if (await confirmDialog({ message: t('restoreFactoryConfirm', { name: drill.name }), danger: true })) {
        commitLib(restoreFactoryDrill(useApp.getState().lib, drillId));
      }
      return;
    case 'delete':
      if (
        await confirmDialog({
          message: t('deleteDrillConfirm', { name: drill.name }),
          danger: true,
          confirmLabel: t('delete'),
        })
      ) {
        commitLib(deleteDrill(useApp.getState().lib, drillId));
      }
      return;
  }
}
