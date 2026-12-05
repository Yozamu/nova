import { useEffect, useRef, type ReactNode } from 'react';
import { updateSettings, useApp } from '../../app/store';
import { setSearch, useNav } from '../../app/nav';
import { useBack } from '../../app/back';
import { useT, type MessageKey } from '../../i18n';
import { CloseIcon, HistoryIcon, MoreIcon, SearchIcon, ShuffleIcon, StarIcon } from '../../ui/icons';
import { folderActions } from './drillActions';
import { folderDisplayName } from './folderName';
import { SEARCH_FILTERS, type SearchFilter } from './search';
import { FAVORITES_ID, RECENTS_ID } from './virtualFolders';

const FILTER_KEYS: Record<SearchFilter, MessageKey> = {
  top: 'filterTop',
  back: 'filterBack',
  left: 'filterLeft',
  right: 'filterRight',
  random: 'filterRandom',
};

/** One scrollable row of folders kept at the top; the magnifier turns it into a search bar. */
export function FolderChips() {
  const t = useT();
  const folders = useApp((s) => s.lib.folders);
  const active = useApp((s) => s.settings.activeFolderId);
  const hasFavorites = useApp((s) => s.settings.favoriteIds.length > 0);
  const hasRecents = useApp((s) => s.history.length > 0);
  const search = useNav((n) => n.search);
  useBack(search !== null, () => setSearch(null));
  // Favorites and recents are icons: short chips, so every folder fits without scrolling.
  const chips: { id: string; name: string; icon?: ReactNode; count?: number }[] = [
    ...(hasFavorites ? [{ id: FAVORITES_ID, name: t('favorites'), icon: <StarIcon filled /> }] : []),
    ...(hasRecents ? [{ id: RECENTS_ID, name: t('recents'), icon: <HistoryIcon /> }] : []),
    ...folders.map((f) => ({
      id: f.id,
      name: folderDisplayName(f, t),
      count: f.builtIn ? undefined : f.drillIds.length,
    })),
  ];
  const row = useRef<HTMLDivElement>(null);
  // Keep the active folder visible (on start and when it changes from elsewhere).
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('.chip.active');
    el?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [active]);

  if (search) {
    const toggle = (f: SearchFilter) =>
      setSearch({
        ...search,
        filters: search.filters.includes(f) ? search.filters.filter((x) => x !== f) : [...search.filters, f],
      });
    return (
      <nav className="chips-bar search-bar" aria-label={t('searchDrills')}>
        <div className="search-row">
          <SearchIcon />
          <input
            type="search"
            autoFocus
            value={search.query}
            placeholder={t('searchDrills')}
            aria-label={t('searchDrills')}
            onChange={(e) => setSearch({ ...search, query: e.target.value })}
          />
          <button className="icon-btn" aria-label={t('closeSearch')} onClick={() => setSearch(null)}>
            <CloseIcon />
          </button>
        </div>
        <div className="chips filters">
          {SEARCH_FILTERS.map((f) => (
            <button
              key={f}
              className={`chip filter-${f}${search.filters.includes(f) ? ' active' : ''}`}
              aria-pressed={search.filters.includes(f)}
              aria-label={t(FILTER_KEYS[f])}
              onClick={() => toggle(f)}
            >
              {f === 'random' ? (
                <span className="chip-icon" title={t(FILTER_KEYS[f])}>
                  <ShuffleIcon />
                </span>
              ) : (
                t(FILTER_KEYS[f])
              )}
            </button>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <nav className="chips-bar" aria-label={t('folders')}>
      <button
        className="icon-btn"
        aria-label={t('searchDrills')}
        onClick={() => setSearch({ query: '', filters: [] })}
      >
        <SearchIcon />
      </button>
      <div className="chips" ref={row}>
        {chips.map((c) => (
          <button
            key={c.id}
            className={`chip${c.id === active ? ' active' : ''}${c.icon ? ' icon-chip' : ''}`}
            aria-pressed={c.id === active}
            aria-label={c.icon ? c.name : undefined}
            title={c.icon ? c.name : undefined}
            onClick={() => updateSettings({ activeFolderId: c.id })}
          >
            {c.icon ?? c.name}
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
