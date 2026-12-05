import { isNative } from '../platform';
import { translate } from '../i18n';
import { log, useApp } from './store';
import { importText } from './dataActions';

/**
 * Android app: open the files and links given to the app ("Open with Nova Drill" on a .csv or .json,
 * or a share link). Share links are handed to `onLink`.
 */
export async function installFileOpening(onLink: (url: string) => Promise<void>): Promise<void> {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  const handle = async (url: string | undefined) => {
    if (!url) return;
    if (/^https?:/i.test(url)) return onLink(url);
    try {
      const { Filesystem, Encoding } = await import('@capacitor/filesystem');
      const { data } = await Filesystem.readFile({ path: url, encoding: Encoding.UTF8 });
      const text = typeof data === 'string' ? data : await data.text();
      const name = decodeURIComponent(url.split('/').pop() ?? '');
      await importText(name, text, translate(useApp.getState().settings.language));
    } catch (e) {
      log('Could not open file: ' + (e instanceof Error ? e.message : String(e)));
    }
  };
  const launch = await App.getLaunchUrl();
  await handle(launch?.url);
  await App.addListener('appUrlOpen', (event) => void handle(event.url));
}
