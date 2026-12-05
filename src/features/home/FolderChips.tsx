import { useEffect, useRef } from 'react';
import { updateSettings, useApp } from '../../app/store';
import { useT } from '../../i18n';
import { MoreIcon } from '../../ui/icons';
import { folderActions } from './drillActions';
import { FAVORITES_ID, RECENTS_ID } from './virtualFolders';

/** One scrollable row of folders, kept at the top while the list scrolls. */
export function FolderChips() {
  const t = useT();
  const folders = useApp((s) => s.lib.folders);
  const active = useApp((s) => s.settings.activeFolderId);
  const hasFavorites = useApp((s) => s.settings.favoriteIds.length > 0);
  const hasRecents = useApp((s) => s.history.length > 0);
  const chips: { id: string; name: string; count?: number }[] = [
    ...(hasFavorites ? [{ id: FAVORITES_ID, name: '★ ' + t('favorites') }] : []),
    ...(hasRecents ? [{ id: RECENTS_ID, name: t('recents') }] : []),
    ...folders.map((f) => ({ id: f.id, name: f.name, count: f.builtIn ? undefined : f.drillIds.length })),
  ];
  const row = useRef<HTMLDivElement>(null);
  // Keep the active folder visible (on start and when it changes from elsewhere).
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('.chip.active');
    el?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [active]);
  return (
    <nav className="chips-bar" aria-label={t('folders')}>
      <div className="chips" ref={row}>
        {chips.map((c) => (
          <button
            key={c.id}
            className={`chip${c.id === active ? ' active' : ''}`}
            aria-pressed={c.id === active}
            onClick={() => updateSettings({ activeFolderId: c.id })}
          >
            {c.name}
            {c.count !== undefined && <span className="count">{c.count}</span>}
          </button>
        ))}
      </div>
      <button className="icon-btn" aria-label={t('folderActions')} onClick={() => void folderActions(t)}>
        <MoreIcon />
      </button>
    </nav>
  );
}
