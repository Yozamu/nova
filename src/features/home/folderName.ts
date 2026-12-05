import type { Folder } from '../../domain/types';
import type { Translate } from '../../i18n';

/** Factory folders follow the app language (Basic / Base…); the user's folders keep their name. */
export function folderDisplayName(f: Folder, t: Translate): string {
  if (f.builtIn && f.id === 'basic') return t('folderBasic');
  if (f.builtIn && f.id === 'combined') return t('folderCombined');
  if (f.builtIn && f.id === 'complex') return t('folderComplex');
  if (f.id === 'custom-a' && f.name === 'Custom A') return t('folderMine');
  return f.name;
}
